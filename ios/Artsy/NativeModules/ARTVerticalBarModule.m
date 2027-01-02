#import "ARTVerticalBarModule.h"
#import <React/RCTUtils.h>
#import <UIKit/UIKit.h>

static NSString *const verticalBarSideChange = @"verticalBarSideChange";

@interface ARTVerticalBarModule ()
@property (nonatomic, weak) UIWindowScene *scene;
@property (nonatomic, strong) id<UITraitChangeRegistration> registration API_AVAILABLE(ios(17.0));
@end

@implementation ARTVerticalBarModule

RCT_EXPORT_MODULE();

- (dispatch_queue_t)methodQueue
{
    return dispatch_get_main_queue();
}

- (NSArray<NSString *> *)supportedEvents
{
    return @[ verticalBarSideChange ];
}

// Will be called when this module's first listener is added.
- (void)startObserving
{
// The SDKs before iOS 27.1 don't have this trait
#if __IPHONE_OS_VERSION_MAX_ALLOWED >= 270100
    if (@available(iOS 27.1, *)) {
        for (UIScene *scene in RCTSharedApplication().connectedScenes) {
            if ([scene isKindOfClass:UIWindowScene.class]) {
                // The app has one window scene, see UIApplicationSupportsMultipleScenes
                self.scene = (UIWindowScene *)scene;
            }
        }

        __weak typeof(self) wself = self;
        self.registration = [self.scene
            registerForTraitChanges:UITraitCollection.systemTraitsAffectingVerticalBarEdge
                        withHandler:^(id<UITraitEnvironment> scene, UITraitCollection *previousTraits) {
                            [wself sendSideFromTraits:scene.traitCollection];
                        }];

        [self sendSideFromTraits:self.scene.traitCollection];
    }
#endif
}

// Will be called when this module's last listener is removed, or when JS reloads.
- (void)stopObserving
{
    if (@available(iOS 17.0, *)) {
        if (self.registration) {
            [self.scene unregisterForTraitChanges:self.registration];
            self.registration = nil;
        }
    }
}

#if __IPHONE_OS_VERSION_MAX_ALLOWED >= 270100
- (void)sendSideFromTraits:(UITraitCollection *)traits API_AVAILABLE(ios(27.1))
{
    id side = [NSNull null];

    if (traits.verticalBarEdge != UIVerticalBarEdgeUnspecified) {
        BOOL isLeading = traits.verticalBarEdge == UIVerticalBarEdgeLeading;
        BOOL isRightToLeft = traits.layoutDirection == UITraitEnvironmentLayoutDirectionRightToLeft;

        side = isLeading == isRightToLeft ? @"right" : @"left";
    }

    [self sendEventWithName:verticalBarSideChange body:@{@"side" : side}];
}
#endif

@end
