import StoreKit

/// StoreKit 2 storefront lookup. Unlike `SKPaymentQueue.storefront`, `Storefront.current` awaits
/// StoreKit, so it doesn't return nil in the window right after launch.
@objc class ARStorefront: NSObject {
    @objc static func currentCountryCode(_ completion: @escaping (String?) -> Void) {
        Task {
            let countryCode = await Storefront.current?.countryCode
            completion(countryCode)
        }
    }
}
