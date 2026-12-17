require "pathname"

# Utility functions

desc "Updates the version string in app.json"
lane :update_version_string do |options|
  new_version = options[:version] || prompt(text: "What is the new human-readable release version?")
  $APP_JSON['version'] = new_version
  $APP_JSON['expo']['runtimeVersion'] = new_version
  write_contents_to_file($APP_JSON_PATH, JSON.pretty_generate($APP_JSON))
end

desc "Checks app store connect if a license agreement needs to be signed"
lane :notify_if_new_license_agreement do
  # TODO: This login method uses a stored session, expires every 30 days and needs to be refreshed via
  # `bundle exec fastlane spaceauth`
  # then update the session env var in .env.releases with the output session
  # this is annoying, keep an eye out for token based auth in future
  client = Spaceship::Tunes.login
  client.team_id = '479887'
  messages = Spaceship::Tunes.client.fetch_program_license_agreement_messages

  # ignore membership expiration warnings, auto-renew should take care of
  if messages.empty? || messages[0].include?('membership expiration')
    puts 'No new developer agreements'
  else
    message = <<~MSG
                :apple: :handshake: :pencil:
                There is a new developer program agreement that needs to be signed to continue shipping!
                Reach out to legal :scales: for approval before signing.
                https://appstoreconnect.apple.com/agreements/#/
              MSG
    puts message
    puts messages[0]
    slack(
      message: message,
      success: false,
      default_payloads: []
    )
  end
end

desc "Notifies in slack if an e2e test failed"
lane :report_e2e_failure do |options|
  s3_url = options[:s3_url]
  error_message = options[:error_message]
  flow_name = options[:flow_name]
  platform = options[:platform] || "unknown"
  puts platform
  # Set platform-specific icon
  platform_icon = case platform.downcase
                  when "ios"
                    "🍏"
                  when "android"
                    "🤖"
                  else
                    "📱"
                  end

  message = <<~MSG
              :x: :tophat:
              E2E test failed for #{platform_icon} #{platform}!
              Flow: #{flow_name}
              Error: `#{error_message}`
              Screenshot at time of failure:
              #{s3_url}
              See github action run for more details.
            MSG

  # Construct GitHub Actions run URL
  github_repo = ENV['GITHUB_REPOSITORY']
  run_id = ENV['GITHUB_RUN_ID']
  github_url = "https://github.com/#{github_repo}/actions/runs/#{run_id}"
  slack(
    channel: '#mobile-alerts',
    message: message,
    success: false,
    payload: {
      'GitHub Actions' => github_url
    },
    default_payloads: []
  )
end

desc "Reports an Eigen release to Datadog Change Tracking"
lane :report_datadog_release do |options|
  api_key = ENV['DATADOG_API_KEY']
  if api_key.to_s.strip.empty?
    UI.important("Skipping Datadog release event: DATADOG_API_KEY not set")
    next
  end

  version       = options[:version]
  build         = options[:build]
  platform      = options[:platform]
  release_type  = options[:release_type] # 'store' | 'ota'
  env           = options[:env] || 'production'
  channel       = options[:channel] # OTA channel (staging/production/canary); nil for store
  timestamp     = options[:timestamp] # ISO 8601; omit to use receipt time. Datadog rejects >18h old.
  site          = ENV['DATADOG_SITE'] || 'datadoghq.com'

  # Resolve the commit of the *build being released*. Store promotions run locally off an older
  # build, so HEAD is the wrong commit — resolve it from the ship tag (resolve_commit: true) and
  # use 'unknown' rather than silently tagging HEAD if the tag can't be found. OTA publishes from
  # HEAD, so HEAD is correct there. Done here (not at the call site) so the git fetch inside
  # resolve_release_commit only runs when we're actually going to send the event.
  commit_full =
    if !options[:commit].to_s.strip.empty?
      options[:commit]
    elsif options[:resolve_commit]
      resolve_release_commit(platform: platform, build_number: build) || 'unknown'
    else
      GIT_COMMIT_HASH
    end
  commit_short = commit_full[0, 10]

  # iOS reports at submit-for-review and Android at the start of a staged rollout — neither is
  # "released" at that moment — whereas an OTA update is already live when we report it.
  action = release_type == 'ota' ? 'released' : 'submitted'

  release_label = [platform, version, build].compact.join('-')
  tags = [
    'service:eigen',
    "env:#{env}",
    "version:#{version}",
    "platform:#{platform}",
    "release_type:#{release_type}",
    "commit:#{commit_short}"
  ]
  tags << "build:#{build}" if build
  tags << "channel:#{channel}" if channel

  # Datadog rejects null values in new_value, so drop any unset keys (e.g. channel on store events).
  new_value = {
    version: version, build: build, platform: platform,
    release_type: release_type, channel: channel, commit: commit_full
  }.compact

  payload = {
    data: {
      type: 'event',
      attributes: {
        category: 'change',
        integration_id: 'custom-events',
        title: "Eigen #{release_type} #{action}: #{release_label}",
        message: "Eigen #{platform} #{version}#{build ? " (#{build})" : ''} #{action} via #{release_type}. Commit #{commit_short}.",
        tags: tags,
        attributes: {
          author: { type: 'automation', name: 'fastlane' },
          changed_resource: { type: 'configuration', name: 'eigen' },
          impacted_resources: [{ type: 'service', name: 'eigen' }],
          new_value: new_value
        }
      }
    }
  }
  payload[:data][:attributes][:timestamp] = timestamp if timestamp

  require 'net/http'
  require 'uri'

  begin
    uri = URI("https://event-management-intake.#{site}/api/v2/events")
    request = Net::HTTP::Post.new(uri)
    request['Content-Type'] = 'application/json'
    request['DD-API-KEY'] = api_key
    request.body = JSON.generate(payload)

    response = Net::HTTP.start(uri.hostname, uri.port, use_ssl: true, open_timeout: 5, read_timeout: 10) { |http| http.request(request) }

    if response.is_a?(Net::HTTPSuccess)
      UI.success("✅ Reported release to Datadog: #{release_label}")
    else
      UI.important("⚠️ Datadog release event not accepted (#{response.code}): #{response.body}")
    end
  rescue StandardError => e
    UI.important("⚠️ Failed to report release to Datadog: #{e.message}")
  end
end

desc "Notifies in slack if a beta failed to deploy"
lane :notify_beta_failed do |options|
  exception = options[:exception]
  message = <<~MSG
              :x: :iphone:
              Looks like the latest eigen beta failed to deploy!
              See GitHub action run for more details.
            MSG

  # Construct GitHub Actions run URL
  github_repo = ENV['GITHUB_REPOSITORY']
  run_id = ENV['GITHUB_RUN_ID']
  github_url = "https://github.com/#{github_repo}/actions/runs/#{run_id}"

  slack(
    message: message,
    success: false,
    payload: {
      'GitHub Actions' => github_url,
      'Exception' => exception.message
    },
    default_payloads: []
  )
end

desc "Notifies in slack if a QA build for the e2e tests failed"
lane :notify_qa_build_failed do |options|
  exception = options[:exception]
  platform = options[:platform] == 'ios' ? '🍏 iOS' : '🤖 Android'
  message = <<~MSG
              :x: :tophat:
              The e2e QA build failed for #{platform}! No e2e tests will run on this build.
              See GitHub action run for more details.
            MSG

  github_url = "https://github.com/#{ENV['GITHUB_REPOSITORY']}/actions/runs/#{ENV['GITHUB_RUN_ID']}"

  slack(
    channel: '#mobile-alerts',
    message: message,
    success: false,
    payload: {
      'GitHub Actions' => github_url,
      'Exception' => exception.message
    },
    default_payloads: []
  )
end

desc "Notifies in slack that the Expo build cache (S3) is broken"
lane :notify_build_cache_broken do |options|
  message = <<~MSG
              :x: :package:
              The Expo build cache is broken: #{options[:message]}
              Until it's fixed, `yarn ios` / `yarn android:cached` compile locally instead of downloading.
            MSG

  github_url = "https://github.com/#{ENV['GITHUB_REPOSITORY']}/actions/runs/#{ENV['GITHUB_RUN_ID']}"

  # SKIP_SLACK_REPORT is set when the workflow runs off main
  unless ENV['SKIP_SLACK_REPORT'].to_s.empty?
    UI.important("Not posting to Slack off main:\n#{message}\n#{github_url}")
    next
  end

  slack(
    channel: '#mobile-alerts',
    message: message,
    success: false,
    payload: {
      'GitHub Actions' => github_url
    },
    default_payloads: []
  )
end

SENTRY_BASE_URL = 'https://artsynet.sentry.io'
SENTRY_PROJECT_ID = '5867225'
SENTRY_DASHBOARD_ID = '622403'

# The Expo tag name is also the Sentry release name, see eigenSentryReleaseName().
def sentry_release_url(release_name)
  "#{SENTRY_BASE_URL}/explore/releases/#{release_name}/?environment=production&project=#{SENTRY_PROJECT_ID}"
end

def sentry_mobile_vitals_url(release_name)
  "#{SENTRY_BASE_URL}/dashboard/#{SENTRY_DASHBOARD_ID}/?environment=production&project=#{SENTRY_PROJECT_ID}&statsPeriod=30d&release=#{release_name}"
end

desc "Notifies in slack that an Expo Update was published to production"
lane :notify_expo_update_published do |options|
  description = options[:description]
  rollout_percentage = options[:rollout_percentage]
  ios_tag = options[:ios_tag]
  android_tag = options[:android_tag]
  release_url = options[:release_url]
  pr_url = options[:pr_url]
  alert_result = options[:alert_result]
  notifications_rerun = options[:notifications_rerun].to_s == 'true'
  run_attempt = options[:run_attempt].to_i

  rollout_line = (rollout_percentage.nil? || rollout_percentage.to_s.empty?) ? 'Rollout: all users' : "Rollout: #{rollout_percentage}% of users"

  github_repo = ENV['GITHUB_REPOSITORY']
  run_id = ENV['GITHUB_RUN_ID']
  run_url = "https://github.com/#{github_repo}/actions/runs/#{run_id}"

  alert_line = if alert_result == 'success'
                 ':bell: A Sentry crash-rate alert is watching this release.'
               else
                 # One platform can succeed while the other fails (fail-fast: false), so don't
                 # claim the release is entirely unwatched - the run says which leg failed.
                 ":warning: *At least one platform has no Sentry crash-rate alert.* Re-run the sentry-alerts job: #{run_url}"
               end

  # Re-running a failed sentry-alerts job re-runs this lane too, so say it isn't a second publish.
  # The workflow works out whether deploy itself ran again - run_attempt alone can't tell.
  rerun_line = notifications_rerun ? "_Re-run of the notifications (attempt #{run_attempt}) - nothing was republished._" : nil

  message = <<~MSG
              :rocket: :iphone:
              An Expo Update was published to *production*.
              #{rollout_line}
              Description: #{description}
              #{alert_line}
            MSG
  message += rerun_line if rerun_line

  # Same monitoring links as a store release, so an OTA update is watched the same way.
  payload = { 'GitHub Actions' => run_url }
  payload['Release'] = release_url if release_url && !release_url.empty?
  payload['Hotfix PR'] = pr_url if pr_url && !pr_url.empty?
  payload['iOS health'] = sentry_release_url(ios_tag) if ios_tag && !ios_tag.empty?
  payload['Android health'] = sentry_release_url(android_tag) if android_tag && !android_tag.empty?
  payload['iOS Mobile Vitals'] = sentry_mobile_vitals_url(ios_tag) if ios_tag && !ios_tag.empty?
  payload['Android Mobile Vitals'] = sentry_mobile_vitals_url(android_tag) if android_tag && !android_tag.empty?

  slack(
    message: message,
    success: true,
    payload: payload,
    default_payloads: []
  )
end

desc "Notifies in slack if an Expo Update failed to publish to production"
lane :notify_expo_update_failed do
  message = <<~MSG
              :x: :iphone:
              An Expo Update publish to *production* failed!
              See GitHub action run for more details.
            MSG

  github_repo = ENV['GITHUB_REPOSITORY']
  run_id = ENV['GITHUB_RUN_ID']
  github_url = "https://github.com/#{github_repo}/actions/runs/#{run_id}"

  slack(
    message: message,
    success: false,
    payload: {
      'GitHub Actions' => github_url
    },
    default_payloads: []
  )
end

desc "Notifies in slack if a new beta is needed"
lane :notify_beta_needed do
  message = <<~MSG
              :warning: :iphone:
              [Eigen](https://github.com/artsy/eigen) Native code has changed, new testflight needed!
              Deploy new betas from main to keep testing.
            MSG
  slack(
    message: message,
    success: false,
    default_payloads: []
  )
end

# Build and upload iOS and Android builds to S3

lane :s3_upload_ios_build do |options|
  UI.message("Uploading iOS build to S3...")

  app_version = options[:app_version]
  archive_root = options[:archive_root] || "../archives"
  app_name = options[:app_name] || "Artsy"

  # Find latest archive
  pattern = File.join(archive_root, "#{app_name}*.xcarchive")
  matching_archives = Dir.glob(pattern)

  UI.user_error!("No .xcarchive found matching pattern #{pattern}") unless matching_archives.any?

  latest_archive = matching_archives.max_by { |f| File.mtime(f) }
  app_path = File.join(latest_archive, "Products/Applications/#{app_name}.app")
  UI.user_error!("App not found at #{app_path}") unless File.exist?(app_path)

  # Create zip
  zip_name = "#{app_name}-#{app_version}.zip"
  zip_path = File.join(archive_root, zip_name)
  latest_zip_path = File.join(archive_root, "#{app_name}-latest.zip")
  app_dir = File.dirname(app_path)
  app_folder = File.basename(app_path)
  zip_path_absolute = Pathname.new(zip_path).realpath.to_s rescue Pathname.new(zip_path).expand_path.to_s

  sh("cd '#{app_dir}' && zip -r '#{zip_path_absolute}' '#{app_folder}'")
  FileUtils.cp(zip_path, latest_zip_path)

  # Upload both versioned and "latest"
  sh("aws s3 cp #{zip_path} #{S3_IOS_BUILDS_PATH}#{zip_name}")
  sh("aws s3 cp #{latest_zip_path} #{S3_IOS_BUILDS_PATH}#{app_name}-latest.zip")

  UI.success("✅ Uploaded #{zip_name} and latest to S3")
end

lane :s3_upload_android_build do |options|
  app_version = options[:app_version]
  app_path = options[:app_path]
  sh('aws s3 cp ' + app_path + ' ' + S3_ANDROID_BUILDS_PATH + app_version.to_s + '.aab')
end

lane :tag_and_push do |options|
  # Do a tag, we use a http git remote so we can have push access
  # as the default remote for circle is read-only
  tag = options[:tag].strip
  message = options[:message]
  `git tag -d "#{tag}"`
  if message
    add_git_tag(tag: tag, message: message)
  else
    add_git_tag(tag: tag)
  end
  `git remote add http https://github.com/artsy/eigen.git || true`
  # use no-verify to skip the pre-push hook
  `git push http #{tag} -f --no-verify`
end

desc 'Create a new version in app store connect'
lane :create_next_app_version do |options|
  api_key = generate_app_store_connect_api_key

  next_version = options[:next_version_code]
  UI.message("Let's create a new app version #{next_version}.")

  deliver(
    api_key: api_key,
    app_version: next_version,
    skip_metadata: true,
    automatic_release: false,
    phased_release: false,
    submit_for_review: false
  )
end

desc "Prepares a new branch with version changes, pushes it, and creates a PR"
lane :prepare_version_update_pr do |options|
  version_change_branch = "version-update-#{Time.now.strftime('%Y%m%d%H%M%S')}"
  commit_message = options[:commit_message]

  sh "git add -A"
  sh "git commit -m '#{commit_message}'"

  sh "git remote add http https://github.com/artsy/eigen.git || true"  # '|| true' to ignore errors if remote already exists

  # Create the new branch in remote and push changes
  sh "git push origin HEAD:refs/heads/#{version_change_branch}"

  pr_url = create_pull_request(
    api_token: ENV["GITHUB_TOKEN"],
    repo: "artsy/eigen",
    title: commit_message,
    head: version_change_branch,
    assignees: ["brainbicycle", "gkartalis"],
    base: "main",
    body: "This PR updates the app version to prepare for next release. #nochangelog"
  )

  pr_url
end

lane :latest_betas do
  api_key = generate_app_store_connect_api_key
  parent_version_name = $APP_JSON['version']
  ios_build_number = latest_testflight_build_number(
    api_key: api_key
  )
  android_build_number = google_play_track_version_codes(
      track: 'alpha'
  ).first

  formatted_ios_build_number = format_build_number(ios_build_number.to_s)
  formatted_android_build_number = android_build_number.to_s

  ios_tag = "ios-#{parent_version_name}-#{formatted_ios_build_number}"
  android_tag = "android-#{parent_version_name}-#{formatted_android_build_number}"

  puts "[INFO] Parent latest version: #{parent_version_name}"
  puts "[INFO] iOS latest version: #{ios_build_number} (tag: #{ios_tag})"
  puts "[INFO] Android latest version: #{android_build_number} (tag: #{android_tag})"

  puts "[INFO] If you are creating a release candidate branch:"
  puts "[INFO] git checkout #{ios_tag}"
  puts "[INFO] git checkout -b #{parent_version_name}-release-candidate"
end

lane :check_flags do
  sh('yarn check-flags')
  flag_file = File.read('./flags.json')
  flags = JSON.parse(flag_file)
  hidden_flags = flags['hiddenFlags']

  if hidden_flags.nil? || hidden_flags.empty?
    puts '[INFO] No hidden flags found!'
  else

    hidden_flags_message = ''
    hidden_flags.each do |flag_name|
      hidden_flags_message += "\n :alert-orange: #{flag_name}"
    end

    message = <<~MSG
      :alert-orange: :checkered_flag: :steam_locomotive: :alert-orange:
      We are getting ready for an app release!

      *Did you forget to set readyForRelease to true :interrobang:*
      *Features HIDDEN in the upcoming release*:
      #{hidden_flags_message}

      If a feature here should be going out this release please follow the docs here:
      https://github.com/artsy/eigen/blob/main/docs/developing_a_feature.md#releasing-a-feature
      @onyx-devs @phires @topaz-devs @diamond-devs @emerald-devs
    MSG
    slack(message: message, default_payloads: [], link_names: true)
  end
end

def generate_app_store_connect_api_key
  app_store_connect_api_key(
    key_id: ENV['ARTSY_APP_STORE_CONNECT_API_KEY_ID'],
    issuer_id: ENV['ARTSY_APP_STORE_CONNECT_API_KEY_ISSUER_ID'],
    key_content: ENV['ARTSY_APP_STORE_CONNECT_API_KEY_CONTENT_BASE64'],
    is_key_content_base64: true,
    in_house: false,
  )
end

def generate_spaceship_token
  Spaceship::ConnectAPI::Token.create(
    key_id: ENV['ARTSY_APP_STORE_CONNECT_API_KEY_ID'],
    issuer_id: ENV['ARTSY_APP_STORE_CONNECT_API_KEY_ISSUER_ID'],
    key: ENV['ARTSY_APP_STORE_CONNECT_API_KEY_CONTENT_BASE64'],
    is_key_content_base64: true,
    in_house: false
  )
end

def increment_version_number(current_version)
  major, minor, patch = current_version.split('.').map(&:to_i)
  new_minor = minor + 1
  "#{major}.#{new_minor}.#{patch}"
end

def format_build_number(build_number)
  # Apple's API returns truncated version/build numbers (eg: 2020.03.19.18 becomes 2020.3.19.18)
  # So we need to add back leading zeroes
  return nil if build_number.nil?

  build_version_components = build_number.split('.')
  detruncated_components = build_version_components.map do |comp|
    comp.length == 1 ? '0' + comp : comp
  end
  detruncated_components.join('.')
end

def testflight_build_already_shipped?(bundle_version)
  # Compares against the latest build number App Store Connect has already accepted for this
  # app. Two beta triggers close together compute the same time-based bundle_version (hourly
  # granularity), so this catches the collision before we spend ~30-60 min building for nothing
  # (and, more importantly, before Sentry sourcemaps get uploaded under a release name that a
  # prior successful run already owns).
  api_key = generate_app_store_connect_api_key
  latest_build_number = latest_testflight_build_number(api_key: api_key)
  format_build_number(latest_build_number.to_s) == bundle_version
end

# The Play API only exposes a track's releases inside an edit, so this opens and discards a throwaway one.
def google_play_track_rollout_percentages(track: 'production')
  result = google_play_api(
    path: "/androidpublisher/v3/applications/net.artsy.app/edits/{edit}/tracks/#{track}",
    edit: true
  )
  json = result[:json]
  releases = json['releases'] if json.is_a?(Hash)
  if releases.nil?
    UI.user_error!("Unexpected Play API response for track '#{track}' (no 'releases' key): #{json.inspect}")
  end

  releases.map do |release|
    {
      name: release['name'],
      version_codes: (release['versionCodes'] || []).join(', '),
      user_fraction: release['userFraction']
    }
  end
end

def play_store_version_already_shipped?(version_code, track: 'alpha')
  # Same idea as testflight_build_already_shipped? above, but for the Play Store alpha track.
  # version_code is normally current-max + 1 (see set_build_version_android), so this only
  # trips when a concurrent run already claimed that version_code (or a later one) first.
  current_max_version_code = google_play_track_version_codes(track: track).first
  version_code.to_i <= current_max_version_code.to_i
end

def firebase_build_already_shipped?(app_id, build_version)
  # Firebase App Distribution has no built-in duplicate-version protection (unlike TestFlight/
  # Play Store), so without this check a same-hour re-trigger would happily re-upload and
  # re-distribute the exact same build. buildVersion is CFBundleVersion on iOS / versionCode on
  # Android, matching what we pass in as build_version here.
  latest_release = firebase_app_distribution_get_latest_release(app: app_id)
  return false if latest_release.nil?

  latest_release[:buildVersion].to_s == build_version.to_s
end

def git_tag_commit_message(tag)
  # Returns the subject line of the commit the tag points to, or nil if the tag doesn't exist.
  msg = `git log -1 --format='%s' "#{tag}^{}" 2>/dev/null`.chomp
  msg.empty? ? nil : msg
end

def remote_tag_exists?(tag)
  !`git ls-remote --tags origin "refs/tags/#{tag}"`.strip.empty?
end

def ensure_tag_pushed!(tag)
  # tag_and_push ignores push failures (it pushes through the `http` remote, which often has no
  # credentials locally). The submission tag triggers release.yml, so make sure it actually landed.
  return if remote_tag_exists?(tag)

  UI.important("Tag #{tag} is not on GitHub, retrying the push via origin.")
  begin
    sh("git push origin #{tag} --no-verify")
  rescue => e
    UI.error(e.message)
  end
  return if remote_tag_exists?(tag)

  UI.user_error!("The submission went through, but tag #{tag} could not be pushed, so the GitHub release won't be created. Push it manually: git push origin #{tag}")
end

def current_expo_fingerprint
  output = sh("bash -c \
              \"pushd ../ > /dev/null && \
              set -o pipefail && \
              npx @expo/fingerprint fingerprint:generate | jq -r '.hash' && \
              popd > /dev/null\"
              ")

  hash = output.to_s.lines.map(&:strip).find { |line| line.match?(/\A[0-9a-f]{40}\z/) } # sha1 hex
  UI.user_error!("Could not parse a fingerprint hash from output:\n#{output}") unless hash
  hash
end

def find_ship_tag(platform:, build_number:)
  # Finds the single ship-time build tag for a promotion, e.g. ios-8.78.0-2026.12.04.16 /
  # android-8.78.0-2026120416. Returns the tag, or nil if there isn't exactly one match.
  # The [0-9] anchor after <platform> keeps the glob from also matching OTA tags
  # (ios-expo-<channel>-<version>-<build_number>), whose segment there is a letter and whose
  # build number shares the same hour format.
  `git fetch --tags 2>/dev/null`
  tags = `git tag -l '#{platform}-[0-9]*-#{build_number}'`.split("\n")
  if tags.length != 1
    UI.important("⚠️ Expected exactly one ship tag for #{platform} build #{build_number}, found #{tags.length}: #{tags.join(', ')}")
    return nil
  end
  tags.first
end

def resolve_promoted_fingerprint(platform:, build_number:)
  # Looks up the ship-time tag for the exact build being promoted and reads back the fingerprint
  # from its annotation message. Falls back to an interactive confirm-and-recompute if the tag
  # can't be found unambiguously.
  ship_tag = find_ship_tag(platform: platform, build_number: build_number)
  promoted_fingerprint = nil
  if ship_tag
    tag_message = `git for-each-ref refs/tags/#{ship_tag} --format='%(contents)'`.strip
    if tag_message.start_with?('fingerprint:')
      candidate = tag_message.sub('fingerprint:', '').strip
      # Rejects malformed annotations (e.g. an error message baked in by a past bug) rather than
      # treating them as a real fingerprint.
      promoted_fingerprint = candidate if candidate.match?(/\A[0-9a-f]{40}\z/) # sha1 hex
    end
  end

  if promoted_fingerprint.nil? || promoted_fingerprint.empty?
    UI.important("⚠️ Could not find a fingerprint tag for build #{build_number}.")
    if UI.confirm("Is your current local checkout the exact release-candidate commit for this build? Only confirm if you're certain — this computes the fingerprint from whatever's currently checked out, as a fallback.")
      promoted_fingerprint = current_expo_fingerprint
      UI.important("Computed fallback fingerprint from current checkout: #{promoted_fingerprint}")
    else
      UI.error("Could not determine the fingerprint for build #{build_number}. The Expo Updates gate for this version will be unusable until s3://mobile-cached-builds/eigen-expo-fingerprint/<version>.txt is set manually.")
    end
  end

  promoted_fingerprint
end

def resolve_release_commit(platform:, build_number:)
  # Resolves the commit of the exact build being promoted from its ship-time tag, so Change
  # Tracking points at the code in the release rather than whatever HEAD happens to be on the
  # machine running the promotion. Returns the full SHA, or nil if the tag can't be found
  # unambiguously (the caller tags the release commit 'unknown').
  ship_tag = find_ship_tag(platform: platform, build_number: build_number)
  return nil unless ship_tag

  commit = `git rev-list -n1 #{ship_tag} 2>/dev/null`.chomp
  commit.match?(/\A[0-9a-f]{40}\z/) ? commit : nil
end

def should_silence_beta_failure?
  # Set this var in CI if you want to silence beta failure alerts for a while
  # E.g. you are working on a ci change
  # It also silences the QA build failure alerts in #mobile-alerts (notify_qa_build_failed)
  # Takes a date of format 2023-01-01, recommend only setting for 1 day in future
  silence_beta_failures_until = ENV['FASTLANE_SILENCE_BETA_FAILURES_UNTIL']
  return false unless silence_beta_failures_until

  silence_until_date = Date.parse(silence_beta_failures_until)
  silence_until_date > Date.today
end

def write_contents_to_file(path, contents)
  File.open(path, 'w') do |file|
    file.puts contents
  end
rescue => e
  UI.error("Failed to write to #{path}: #{e.message}")
end

# QA builds upload as Artsy-latest, the build main's nightly e2e runs test. QA_BUILD_NAME uploads a
# branch's build under its own name instead, so it doesn't replace main's (see build-qa-ios.yml).
def qa_build_name
  name = ENV['QA_BUILD_NAME'].to_s.strip
  name.empty? ? 'latest' : name
end

def upload_ios_qa_to_s3
  app_name = "Artsy"
  derived_data_path = ENV['DERIVED_DATA_PATH'] || 'derived_data'
  s3_dest = "#{S3_IOS_BUILDS_PATH}#{app_name}-#{qa_build_name}.zip"
  configuration = "QA"

  # Find the .app bundle
  project_root = File.expand_path('..')
  full_derived_data_path = File.expand_path(derived_data_path, project_root)
  app_search_pattern = "#{full_derived_data_path}/Build/Products/#{configuration}-iphonesimulator/#{app_name}.app"
  app_path = Dir.glob(app_search_pattern).first

  if app_path.nil? || !File.exist?(app_path)
    UI.error("❌ .app not found at: #{app_search_pattern}")
    UI.error("Searched in: #{full_derived_data_path}/Build/Products/#{configuration}-iphonesimulator/")
    raise "iOS QA app build not found"
  end

  UI.success("✅ Found app at: #{app_path}")

  # Zip the .app bundle
  zip_name = "#{app_name}-latest.zip"
  app_dir = File.dirname(app_path)
  app_basename = File.basename(app_path)

  Dir.chdir(app_dir) do
    sh("zip -r #{zip_name} #{app_basename}")
  end

  # Upload to S3
  zip_path = File.join(app_dir, zip_name)
  sh("aws s3 cp #{zip_path} #{s3_dest}")
  UI.success("✅ Uploaded #{zip_name} to #{s3_dest}")
end

def upload_android_qa_to_s3(apk_path)
  app_name = "Artsy"
  s3_dest = "#{S3_ANDROID_BUILDS_PATH}#{app_name}-#{qa_build_name}.apk"

  if apk_path.nil? || !File.exist?(apk_path)
    UI.error("❌ QA APK not found at: #{apk_path}")
    raise "Android QA app build not found"
  end

  UI.success("✅ Found apk at: #{apk_path}")

  # Copy and rename the APK for consistent S3 naming
  apk_name = "#{app_name}-latest.apk"
  sh("cp #{apk_path} #{apk_name}")

  # Upload to S3
  sh("aws s3 cp #{apk_name} #{s3_dest}")
  UI.success("✅ Uploaded #{apk_name} to #{s3_dest}")
end

def ios_build_params(deployment_target)
  case deployment_target
  when 'testflight'
    {
      build_path: "archives",
      workspace: 'ios/Artsy.xcworkspace',
      scheme: 'Artsy',
      export_method: 'app-store',
      codesigning_identity: 'Apple Distribution: Art.sy Inc. (23KMWZ572J)',
      silent: true
    }
  when 'firebase'
    {
      build_path: "archives",
      workspace: 'ios/Artsy.xcworkspace',
      scheme: 'Artsy (QA)',
      export_method: 'ad-hoc',
      codesigning_identity: 'Apple Distribution: Art.sy Inc. (23KMWZ572J)',
      silent: true
    }
  when 'simulator_qa'
    {
      derived_data_path: "derived_data",
      build_path: "archives",
      workspace: 'ios/Artsy.xcworkspace',
      scheme: 'Artsy (QA)',
      export_method: "development",
      codesigning_identity: 'Apple Distribution: Art.sy Inc. (23KMWZ572J)',
      skip_archive: true,
      configuration: 'QA',
      destination: 'generic/platform=iOS Simulator',
      silent: true,
      sdk: 'iphonesimulator',
      xcargs: "GCC_PREPROCESSOR_DEFINITIONS='$(inherited)'"
    }
  else
    raise "Unknown deployment target: #{deployment_target}"
  end
end
