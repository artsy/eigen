import StoreKit

/// StoreKit 2 lookup of the App Store storefront the account is signed into.
/// `Storefront.current` awaits StoreKit, so unlike `SKPaymentQueue.storefront` it does not return
/// nil during the window right after launch — no retry loop needed on the JS side.
@objc class ARStorefront: NSObject {
    @objc static func currentCountryCode(_ completion: @escaping (String?) -> Void) {
        Task {
            let countryCode = await Storefront.current?.countryCode
            completion(countryCode)
        }
    }
}
