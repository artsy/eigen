const OFF = "off"
const WARN = "warn"
const ERR = "error"

const APP_RESTRICTED_IMPORT_PATHS = [
  {
    name: "relay-runtime",
    importNames: ["graphql"],
    message: "Please import `graphql` from `react-relay`.",
  },
  {
    name: "app/system/navigation/navigate",
    importNames: ["navigate"],
    message:
      "Please use `RouterLink` instead of `navigate` (to support prefetching). If this is not possible, you can import `navigate` by adding a '// eslint-disable-next-line no-restricted-imports' comment.",
  },
  {
    name: "react-native",
    importNames: ["Keyboard"],
    message: "Please use KeyboardController from 'react-native-keyboard-controller' instead.",
  },
  {
    name: "@artsy/palette-mobile",
    importNames: ["Popover"],
    message:
      "Please use `OnboardingPopover` from 'app/Components/ProgressiveOnboarding/OnboardingPopover' instead. Every palette `Popover` is a full-screen native <Modal>: two at once, or one left mounted, blocks all touches in the app. `OnboardingPopover` owns the shared lock and the watchdogs that recover a stuck one.",
  },
]

module.exports = {
  root: true,
  plugins: [
    "@typescript-eslint",
    "jest",
    "no-relative-import-paths",
    "react-hooks",
    "testing-library",
    "artsy",
    "local-rules",
  ],
  extends: [
    "eslint:recommended",
    "plugin:react-native-a11y/basic",
    "plugin:testing-library/react",
    "plugin:@typescript-eslint/recommended-requiring-type-checking",
    "plugin:@typescript-eslint/recommended",
    "plugin:import/recommended",
    "plugin:import/typescript",
    "plugin:react/jsx-runtime",
    "plugin:react/recommended",
    "plugin:react-hooks/recommended",
    "prettier", // "prettier" needs to be last!
  ],
  parser: "@typescript-eslint/parser",
  parserOptions: {
    ecmaFeatures: {
      jsx: true,
    },
    ecmaVersion: 6,
    sourceType: "module",
  },
  settings: {
    react: {
      version: "detect",
    },
    "local-rules": "./eslint-rules",
  },
  rules: {
    /**
     * Errors
     */
    "local-rules/no-palette-icon-imports": ERR,
    "local-rules/no-onpress-in-routerlink": ERR,
    "local-rules/no-status-bar-style-in-navigation-options": ERR,
    "artsy/no-uselazyloadquery-inside-suspense": ERR,
    "import/order": [
      ERR,
      {
        alphabetize: { order: "asc" },
        groups: ["builtin", "external", "internal", "index", "sibling", "parent", "object", "type"],
        warnOnUnassignedImports: true,
      },
    ],
    "import/no-duplicates": ERR,
    "react/jsx-curly-brace-presence": ERR,
    "react/jsx-no-leaked-render": [ERR, { validStrategies: ["coerce", "ternary"] }],
    "react-hooks/rules-of-hooks": ERR,
    /**
     * Rules for tests see https://github.com/testing-library/eslint-plugin-testing-library#supported-rules for details
     * on default enabled rules or to remove rules.
     */

    "testing-library/no-global-regexp-flag-in-query": OFF,

    /**
     * Warnings
     */

    "@typescript-eslint/no-unused-vars": [
      WARN,
      {
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_",
        caughtErrorsIgnorePattern: "^_",
      },
    ],
    "no-relative-import-paths/no-relative-import-paths": [
      WARN,
      { allowSameFolder: true, rootDir: "src" },
    ],

    /**
     * Disabled
     */

    "@typescript-eslint/await-thenable": OFF,
    "@typescript-eslint/ban-ts-comment": OFF,
    "@typescript-eslint/ban-types": OFF,
    "@typescript-eslint/explicit-module-boundary-types": OFF,
    "@typescript-eslint/no-implied-eval": OFF,
    "@typescript-eslint/no-empty-function": OFF,
    "@typescript-eslint/no-explicit-any": OFF,
    "@typescript-eslint/no-floating-promises": OFF,
    "@typescript-eslint/no-for-in-array": OFF,
    "@typescript-eslint/no-misused-promises": OFF,
    "@typescript-eslint/no-non-null-asserted-optional-chain": OFF,
    "@typescript-eslint/no-non-null-assertion": ERR,
    "@typescript-eslint/no-unnecessary-type-assertion": OFF,
    "@typescript-eslint/no-unsafe-argument": OFF,
    "@typescript-eslint/no-unsafe-assignment": OFF,
    "@typescript-eslint/no-unsafe-call": OFF,
    "@typescript-eslint/no-unsafe-member-access": OFF,
    "@typescript-eslint/no-unsafe-return": OFF,
    "@typescript-eslint/no-var-requires": OFF,
    "@typescript-eslint/require-await": OFF,
    "@typescript-eslint/restrict-plus-operands": OFF,
    "@typescript-eslint/restrict-template-expressions": OFF,
    "@typescript-eslint/strict-boolean-expressions": OFF,
    "@typescript-eslint/unbound-method": OFF,
    "import/default": OFF,
    "import/namespace": OFF,
    "import/no-named-as-default-member": OFF,
    "import/no-named-as-default": OFF,
    "import/no-unresolved": OFF,
    "no-control-regex": OFF,
    "no-empty-pattern": OFF,
    "no-extra-boolean-cast": OFF,
    "no-redeclare": OFF,
    "no-undef": OFF,
    "no-useless-catch": OFF,
    "no-useless-escape": OFF,
    "react/display-name": OFF,
    "react/jsx-uses-react": OFF,
    "react/no-children-prop": OFF,
    "react/no-unescaped-entities": OFF,
    "react/react-in-jsx-scope": OFF,
    "react/prop-types": OFF,
    "react-native/no-inline-styles": OFF,
    "react-hooks/exhaustive-deps": WARN, // we don't care about this rule, since it's often wrong. it's helpful, but often wrong.
    "react-native-a11y/has-accessibility-hint": OFF,
    "no-restricted-imports": [
      "error",
      {
        paths: APP_RESTRICTED_IMPORT_PATHS,
      },
    ],
  },
  overrides: [
    {
      // The route table and `navigate` are imported by nearly every file. If one of them imports a
      // screen, Jest counts every test as related to that screen and CI runs far more tests than
      // it needs to. Screens belong in `routeScreens.ts`. `queryPrefetching` is imported by every
      // component that prefetches, so it gets the screens passed in at app start instead.
      files: [
        "src/app/Navigation/routes.tsx",
        "src/app/Navigation/navigationRef.ts",
        "src/app/Navigation/AuthenticatedRoutes/tabsConstants.ts",
        "src/app/Navigation/AuthenticatedRoutes/tabsTracks.ts",
        "src/app/Navigation/utils/addRoute.ts",
        "src/app/Navigation/utils/getDomainMap.ts",
        "src/app/Navigation/utils/moduleDefinitions.ts",
        "src/app/system/navigation/navigate.ts",
        "src/app/system/navigation/utils/matchRoute.ts",
        "src/app/system/navigation/utils/RouteMatcher.ts",
        "src/app/utils/queryPrefetching.ts",
      ],
      rules: {
        "no-restricted-imports": [
          ERR,
          {
            paths: APP_RESTRICTED_IMPORT_PATHS,
            patterns: [
              {
                // gitignore-style: re-include the folder before the one file in it. `**/` also
                // catches relative imports such as `../../Scenes/Artist/Artist`.
                group: [
                  "**/Scenes/*",
                  "!**/Scenes/BottomTabs",
                  "**/Scenes/BottomTabs/*",
                  "!**/Scenes/BottomTabs/BottomTabType",
                ],
                message:
                  "Don't import screens here: nearly every file imports this one, so every test would depend on them. Register screens in `routeScreens.ts`.",
              },
              {
                // Relative forms are listed one by one: `**/Navigation` would also match the
                // `app/Navigation` folder and so everything in it.
                group: [
                  "**/routeScreens",
                  "**/Navigation/utils/modules",
                  "**/Navigation/Navigation",
                  "**/AuthenticatedRoutes/Tabs",
                  "./modules",
                  "./utils/modules",
                  "./Navigation",
                  "../Navigation",
                  "./Tabs",
                ],
                message:
                  "This file imports every screen. Use `moduleDefinitions`, `navigationRef`, `tabsConstants` or `tabsTracks` instead.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["*.tests.ts", "*.tests.tsx"],
      rules: {
        "@typescript-eslint/no-non-null-assertion": OFF,
      },
    },
    {
      files: [
        "*.tests.ts",
        "*.tests.tsx",
        // shared test helpers and mocks that aren't test files themselves
        "**/__tests__/**",
        "src/app/utils/tests/**",
      ],
      rules: {
        // App-level import restrictions don't apply to tests, but tests must not depend on
        // react-test-renderer: RNTL v14 drops it in favour of `test-renderer`.
        "no-restricted-imports": [
          ERR,
          {
            paths: [
              {
                name: "react-test-renderer",
                message:
                  "Use @testing-library/react-native (`renderWithWrappers`, `screen`, `act`) instead. RNTL v14 drops react-test-renderer.",
              },
            ],
            patterns: [
              {
                group: ["react-test-renderer/*"],
                message:
                  "Use @testing-library/react-native instead. RNTL v14 drops react-test-renderer.",
              },
            ],
          },
        ],
        "no-restricted-syntax": [
          ERR,
          {
            selector: "Identifier[name=/^UNSAFE_(root|(get|query)(All)?By(Type|Props))$/]",
            message:
              "UNSAFE_* queries are removed in RNTL v14. Query by role, label, text or testID instead.",
          },
          {
            selector: "Identifier[name=/^(get|query|find)(All)?ByA11yHint$/]",
            message: "Use *ByHintText instead.",
          },
        ],
      },
    },
    {
      files: [
        "**/__tests__/**/*.[jt]s?(x)",
        "**/?(*.)+(spec|test).[jt]s?(x)",
        "src/**/*.tests.ts",
        "src/**/*.tests.tsx",
      ],
      extends: ["plugin:testing-library/react"],
      parserOptions: {
        project: "./tsconfig.json",
        tsconfigRootDir: __dirname,
        // @react-native/typescript-config lists `es2024.promise`, which @typescript-eslint/parser v5
        // can't map to scope-analysis globals. Setting `lib` here skips that lookup; type
        // information still comes from the full tsconfig.
        lib: ["esnext"],
      },
      rules: {
        // RNTL v14 makes fireEvent async (and userEvent already is), so awaiting them must be allowed.
        "testing-library/no-await-sync-events": OFF,
        // render, fireEvent, act and our test helpers are async: a missing `await` lets the test
        // continue before React has flushed.
        "@typescript-eslint/no-floating-promises": ERR,
        // fdescribe/fit/.only silently skip every other test in the file
        "jest/no-focused-tests": ERR,
      },
    },
  ],
}
