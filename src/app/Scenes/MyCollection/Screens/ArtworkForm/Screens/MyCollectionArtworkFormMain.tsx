import { ActionType, ContextModule, DeleteCollectedArtwork, OwnerType } from "@artsy/cohesion"
import {
  Box,
  Button,
  Flex,
  Input,
  InputRef,
  Join,
  Separator,
  Spacer,
  Text,
  useColor,
  useScreenDimensions,
} from "@artsy/palette-mobile"
import { useActionSheet } from "@expo/react-native-action-sheet"
import { StackScreenProps } from "@react-navigation/stack"
import { captureMessage } from "@sentry/react-native"
import { AbandonFlowModal } from "app/Components/AbandonFlowModal"
import { MoneyInput } from "app/Components/Input/MoneyInput"
import { LocationAutocomplete, buildLocationDisplay } from "app/Components/LocationAutocomplete"
import { NavigationHeader } from "app/Components/NavigationHeader"
import { SelectRef } from "app/Components/Select"
import { ScreenMargin } from "app/Scenes/MyCollection/Components/ScreenMargin"
import { ArrowDetails } from "app/Scenes/MyCollection/Screens/ArtworkForm/Components/ArrowDetails"
import { ArtistCustomArtist } from "app/Scenes/MyCollection/Screens/ArtworkForm/Components/ArtistCustomArtist"
import { ArtistSearchResult } from "app/Scenes/MyCollection/Screens/ArtworkForm/Components/ArtistSearchResult"
import { CategoryPicker } from "app/Scenes/MyCollection/Screens/ArtworkForm/Components/CategoryPicker"
import { Dimensions } from "app/Scenes/MyCollection/Screens/ArtworkForm/Components/Dimensions"
import { MyCollectionArtworkFormDeleteArtworkModal } from "app/Scenes/MyCollection/Screens/ArtworkForm/Components/MyCollectionArtworkFormDeleteArtworkModal"
import { Rarity } from "app/Scenes/MyCollection/Screens/ArtworkForm/Components/Rarity"
import { useArtworkForm } from "app/Scenes/MyCollection/Screens/ArtworkForm/Form/useArtworkForm"
import { MyCollectionArtworkStore } from "app/Scenes/MyCollection/Screens/ArtworkForm/MyCollectionArtworkStore"
import { ArtworkFormValues } from "app/Scenes/MyCollection/State/MyCollectionArtworkModel"
import { deleteUserInterest } from "app/Scenes/MyCollection/mutations/deleteUserInterest"
import { myCollectionDeleteArtwork } from "app/Scenes/MyCollection/mutations/myCollectionDeleteArtwork"
import { Currency } from "app/Scenes/Search/UserPrefsModel"
import { GlobalStore } from "app/store/GlobalStore"
import { dismissModal, goBack, popToRoot } from "app/system/navigation/navigate"
import { artworkMediumCategories } from "app/utils/artworkMediumCategories"
import { LocationWithDetails } from "app/utils/googleMaps"
import { useAndroidActionSheetStyles } from "app/utils/hooks/useAndroidActionSheetStyles"
import { KeyboardAwareForm } from "app/utils/keyboard/KeyboardAwareForm"
import { refreshMyCollection } from "app/utils/refreshHelpers"
import { showPhotoActionSheet } from "app/utils/requestPhotos"
import { useFormikContext } from "formik"
import { isEmpty } from "lodash"
import React, { useCallback, useEffect, useRef, useState } from "react"
import { Alert, LayoutChangeEvent, TouchableOpacity } from "react-native"
import { KeyboardAwareScrollViewRef, KeyboardStickyView } from "react-native-keyboard-controller"
import { useTracking } from "react-tracking"
import type { ArtworkFormScreen } from "app/Scenes/MyCollection/Screens/ArtworkForm/MyCollectionArtworkForm"

const SHOW_FORM_VALIDATION_ERRORS_IN_DEV = false

export const MyCollectionArtworkFormMain: React.FC<
  StackScreenProps<ArtworkFormScreen, "ArtworkFormMain">
> = ({ navigation }) => {
  const { trackEvent } = useTracking()

  const artworkActions = GlobalStore.actions.myCollection.artwork
  const dirtyFormCheckValues = GlobalStore.useAppState(
    (state) => state.myCollection.artwork.sessionState.dirtyFormCheckValues
  )
  const storePhotos = GlobalStore.useAppState(
    (state) => state.myCollection.artwork.sessionState.formValues.photos
  )

  const [showAbandonModal, setShowAbandonModal] = useState(false)
  const [showDeleteArtistModal, setShowDeleteArtistModal] = useState(false)
  const [bottomOffset, setBottomOffset] = useState(0)

  const { formik } = useArtworkForm()
  const color = useColor()
  const { bottom } = useScreenDimensions().safeAreaInsets

  const { showActionSheetWithOptions } = useActionSheet()
  const androidCustomSheetStyles = useAndroidActionSheetStyles()

  const { mode, artwork } = MyCollectionArtworkStore.useStoreState((state) => state)

  const addOrEditLabel = mode === "edit" ? "Edit" : "Add"
  const formikValues = formik?.values
  const preferredCurrency = GlobalStore.useAppState((state) => state.userPrefs.currency)
  const initialCurrency = formikValues.pricePaidCurrency?.length
    ? formikValues.pricePaidCurrency
    : preferredCurrency

  // Input refs
  const titleRef = useRef<InputRef>(null)
  const categoryRef = useRef<SelectRef>(null)
  const yearRef = useRef<InputRef>(null)
  const materialsRef = useRef<InputRef>(null)
  const rarityRef = useRef<SelectRef>(null)
  const dimensionsRef = useRef<InputRef>(null)
  const priceRef = useRef<InputRef>(null)
  const provenanceRef = useRef<InputRef>(null)
  const locationRef = useRef<InputRef>(null)
  const notesRef = useRef<InputRef>(null)

  useEffect(() => {
    const isDirty = isFormDirty()
    const backListener = navigation.addListener("beforeRemove", (e) => {
      e.preventDefault()
      if (isDirty) {
        Alert.alert(
          "Do you want to discard your changes?",
          "Leaving this screen will discard any changes you have made on this form.",
          [
            { text: "Keep editing", style: "cancel", onPress: () => null },
            {
              text: "Discard",
              style: "destructive",
              onPress: () => {
                if (mode === "edit" || !formikValues.artistSearchResult) {
                  GlobalStore.actions.myCollection.artwork.resetForm()
                } else {
                  GlobalStore.actions.myCollection.artwork.resetFormButKeepArtist()
                }
                navigation.dispatch(e.data.action)
              },
            },
          ]
        )
      } else {
        GlobalStore.actions.myCollection.artwork.resetForm()
        navigation.dispatch(e.data.action)
      }
    })
    return backListener
  }, [navigation, formik.values, dirtyFormCheckValues])

  // Sync photos from GlobalStore into Formik. This covers both inline photo
  // selection and changes made on the AddPhotos screen. Photos only change on
  // explicit user actions, so this never fires during typing.
  useEffect(() => {
    formik.setFieldValue("photos", storePhotos)
  }, [storePhotos])

  const isFormDirty = useCallback(() => {
    // Check if any fields are filled out when adding a new artwork
    if (mode === "add") {
      return Object.getOwnPropertyNames(formikValues).find(
        (key) =>
          !["pricePaidCurrency", "metric", "photos", "customArtist"].includes(key) &&
          !key.startsWith("artist") &&
          (formikValues as { [key: string]: any })[key]
      )

      // Check if any fields are different from the original values when editing an artwork
    } else {
      // if you fill an empty field then delete it again, it changes from null to ""
      const isEqual = (aVal: any, bVal: any) =>
        (aVal === "" || aVal === null) && (bVal === "" || bVal === null) ? true : aVal === bVal

      return Object.getOwnPropertyNames(dirtyFormCheckValues).reduce(
        (accum: boolean, key: string) =>
          accum ||
          !isEqual(
            (formikValues as { [key: string]: any })[key],
            (dirtyFormCheckValues as { [key: string]: any })[key]
          ),
        false
      )
    }
  }, [JSON.stringify(formikValues), JSON.stringify(dirtyFormCheckValues)])

  const clearForm = async () => {
    const formIsDirty = isFormDirty()

    if (formIsDirty) {
      const discardData = await new Promise((resolve) =>
        showActionSheetWithOptions(
          {
            title: "Do you want to discard your changes?",
            options: ["Discard", "Keep editing"],
            destructiveButtonIndex: 0,
            cancelButtonIndex: 1,
            useModal: true,
            ...androidCustomSheetStyles,
          },
          (buttonIndex) => {
            if (buttonIndex === 0) {
              resolve(true)
            }
          }
        )
      )

      if (!discardData) {
        return
      }
    }

    if (mode === "edit") {
      // Reset the form with the initial values from the artwork
      GlobalStore.actions.myCollection.artwork.updateFormValues(dirtyFormCheckValues)
    } else {
      GlobalStore.actions.myCollection.artwork.resetFormButKeepArtist()
    }
  }

  const handleCategory = (category: string) => {
    formik.handleChange("category")(category)
    yearRef.current?.focus()
  }

  const handleBackButtonPress = () => {
    if (mode === "edit") {
      goBack()
    } else {
      navigation.goBack()
    }
  }
  // To make the location input auto-suggestion dropdown visible when the keyboard is up,
  // we scroll the y position of the location input to move it to the top of the screen.
  const [locationInputYCoordinate, setLocationInputYCoordinate] = useState<number>(0)
  const scrollViewRef = useRef<KeyboardAwareScrollViewRef>(null)

  const scrollToLocationInput = useCallback(() => {
    scrollViewRef.current?.scrollTo({ y: locationInputYCoordinate })
  }, [locationInputYCoordinate])

  const deleteArtwork = async (shouldDeleteArtist?: boolean) => {
    if (!artwork) return

    trackEvent(tracks.deleteCollectedArtwork(artwork.internalID, artwork?.slug))
    try {
      // TODO: Fix this separetely
      if (!__TEST__) {
        await myCollectionDeleteArtwork(artwork.internalID)
      }

      if (shouldDeleteArtist && formikValues.artistSearchResult?.internalID) {
        await deleteUserInterest({
          id: formikValues.artistSearchResult.internalID,
        })

        setShowDeleteArtistModal(false)
      }
      refreshMyCollection()
      dismissModal()
      popToRoot()
    } catch (e) {
      if (__DEV__) {
        console.error(e)
      } else {
        captureMessage(`deleteArtwork ${JSON.stringify(e)}`)
      }
      Alert.alert("An error ocurred", typeof e === "string" ? e : undefined)
    }
  }

  const handleOnLayout = useCallback(
    (event: LayoutChangeEvent) => {
      setBottomOffset(event.nativeEvent.layout.height + bottom)
    },
    [setBottomOffset, bottom]
  )

  return (
    <Flex flex={1}>
      {formikValues.artistSearchResult?.internalID ? (
        <MyCollectionArtworkFormDeleteArtworkModal
          visible={showDeleteArtistModal}
          hideModal={() => setShowDeleteArtistModal(false)}
          deleteArtwork={deleteArtwork}
          artistID={formikValues.artistSearchResult.internalID}
        />
      ) : null}

      <NavigationHeader
        onLeftButtonPress={() => {
          if (isFormDirty() && mode === "edit") {
            setShowAbandonModal(true)
          } else {
            handleBackButtonPress()
          }
        }}
        rightButtonText={isFormDirty() ? "Clear" : undefined}
        onRightButtonPress={
          isFormDirty()
            ? () => {
                clearForm()
              }
            : undefined
        }
        hideBottomDivider
      >
        {addOrEditLabel} Details
      </NavigationHeader>

      <AbandonFlowModal
        isVisible={!!showAbandonModal && mode === "edit"}
        title="Leave without saving?"
        subtitle="Changes you have made so far will not be saved."
        leaveButtonTitle="Leave Without Saving"
        continueButtonTitle="Continue Editing"
        onDismiss={() => setShowAbandonModal(false)}
        onLeave={handleBackButtonPress}
      />

      <KeyboardAwareForm ref={scrollViewRef} bottomOffset={bottomOffset}>
        <Flex>
          <Flex p={2}>
            <Join separator={<Spacer y={2} />}>
              <ArtistField />

              <Input
                ref={titleRef}
                title="Title"
                onChangeText={formik.handleChange("title")}
                onBlur={formik.handleBlur("title")}
                testID="TitleInput"
                required
                accessibilityLabel="Title"
                value={formikValues.title}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => categoryRef.current?.openSelectModal()}
              />

              <CategoryPicker<string>
                ref={categoryRef}
                value={formikValues.category}
                options={artworkMediumCategories}
                handleChange={handleCategory}
              />

              <Input
                ref={yearRef}
                title="Year"
                keyboardType="number-pad"
                placeholder="Year created"
                onChangeText={formik.handleChange("date")}
                onBlur={formik.handleBlur("date")}
                testID="DateInput"
                accessibilityLabel="Year"
                value={formikValues.date}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => materialsRef.current?.focus()}
              />

              <Input
                ref={materialsRef}
                title="Materials"
                placeholder="Oil on canvas, mixed media, lithograph.."
                onChangeText={formik.handleChange("medium")}
                onBlur={formik.handleBlur("medium")}
                testID="MaterialsInput"
                accessibilityLabel="Materials"
                value={formikValues.medium}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => rarityRef.current?.openSelectModal()}
              />

              <Rarity
                selectRef={rarityRef}
                onSubmitEditing={() => dimensionsRef.current?.focus()}
              />

              <Dimensions ref={dimensionsRef} onSubmitEditing={() => priceRef.current?.focus()} />

              <MoneyInput
                ref={priceRef}
                accessibilityLabel="Price paid"
                currencyTextVariant="xs"
                format
                initialValues={{
                  currency: initialCurrency as Currency,
                  amount: formikValues.pricePaidDollars,
                }}
                keyboardType="decimal-pad"
                onChange={(values) => {
                  formik.handleChange("pricePaidDollars")(values.amount ?? "")
                  formik.handleChange("pricePaidCurrency")(values.currency ?? "")
                  GlobalStore.actions.userPrefs.setCurrency(values.currency as Currency)
                }}
                placeholder="Price paid"
                shouldDisplayLocalError={false}
                title="Price Paid"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => provenanceRef.current?.focus()}
              />

              <Input
                ref={provenanceRef}
                multiline
                title="Provenance"
                maxLength={500}
                showLimit
                placeholder="Describe how you acquired the artwork"
                value={formikValues.provenance}
                accessibilityLabel="Describe how you acquired the artwork"
                onChangeText={formik.handleChange("provenance")}
                testID="ProvenanceInput"
              />

              <Box
                onLayout={({ nativeEvent }) => {
                  setLocationInputYCoordinate(nativeEvent.layout.y)
                }}
              >
                <LocationAutocomplete
                  inputRef={locationRef}
                  allowCustomLocation
                  title="Location"
                  testID="LocationInput"
                  placeholder="Enter city where artwork is located"
                  displayLocation={buildLocationDisplay(formikValues.collectorLocation)}
                  onFocus={scrollToLocationInput}
                  onChange={(location: LocationWithDetails) => {
                    formik.setFieldValue("collectorLocation", {
                      city: location.city,
                      state: location.state,
                      country: location.country,
                      countryCode: location.countryCode,
                    })
                  }}
                  accessibilityLabel="Enter city where the artwork is located"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => notesRef.current?.focus()}
                />
              </Box>

              <Input
                ref={notesRef}
                multiline
                maxLength={500}
                showLimit
                title="Notes"
                onChangeText={formik.handleChange("confidentialNotes")}
                onBlur={formik.handleBlur("confidentialNotes")}
                testID="NotesInput"
                accessibilityLabel="Notes"
                value={formikValues.confidentialNotes}
              />
            </Join>
          </Flex>

          <Spacer y={1} />

          <PhotosButton
            testID="PhotosButton"
            onPress={() => {
              if (isEmpty(formikValues.photos)) {
                showPhotoActionSheet(showActionSheetWithOptions, true).then((photos) => {
                  artworkActions.addPhotos(photos)
                })
              } else {
                requestAnimationFrame(() => {
                  navigation.navigate("AddPhotos")
                })
              }
            }}
          />

          <Spacer y={2} />

          <ScreenMargin>
            {mode === "edit" && !!artwork && (
              <Text
                my={2}
                variant="sm"
                underline
                color={color("red100")}
                textAlign="center"
                onPress={() => setShowDeleteArtistModal(true)}
                testID="DeleteButton"
              >
                Delete artwork
              </Text>
            )}
          </ScreenMargin>

          {/* Show validation errors during development */}
          {!!(SHOW_FORM_VALIDATION_ERRORS_IN_DEV && __DEV__ && formik.errors) && (
            <ScreenMargin>
              <Box my={2}>
                <Text variant="sm">Errors: {JSON.stringify(formik.errors)}</Text>
              </Box>
            </ScreenMargin>
          )}
        </Flex>
      </KeyboardAwareForm>

      <KeyboardStickyView onLayout={handleOnLayout} offset={{ opened: bottom }}>
        <Box p={2} backgroundColor="mono0">
          <Button
            disabled={!formik.isValid || !isFormDirty()}
            block
            onPress={() => formik.handleSubmit()}
            testID="CompleteButton"
            haptic
          >
            {mode === "edit" ? "Save changes" : "Complete"}
          </Button>
        </Box>
      </KeyboardStickyView>
    </Flex>
  )
}

const ArtistField: React.FC = () => {
  const formik = useFormikContext<ArtworkFormValues>()

  if (formik.values.artistSearchResult) {
    return <ArtistSearchResult result={formik.values.artistSearchResult} />
  } else if (formik.values.customArtist) {
    return <ArtistCustomArtist artist={formik.values.customArtist} />
  } else
    return (
      <Input
        title="Artist"
        placeholder="Artist"
        onChangeText={formik.handleChange("artistDisplayName")}
        onBlur={formik.handleBlur("artistDisplayName")}
        testID="ArtistDisplayNameInput"
        required
        accessibilityLabel="Artist Name"
        value={formik.values.artistDisplayName}
      />
    )
}

const PhotosButton: React.FC<{ onPress: () => void; testID?: string }> = ({ onPress, testID }) => {
  const artworkState = GlobalStore.useAppState((state) => state.myCollection.artwork)
  const photos = artworkState.sessionState.formValues.photos

  return (
    <>
      <Separator />
      <TouchableOpacity accessibilityRole="button" onPress={onPress} testID={testID}>
        <Spacer y={2} />
        <ScreenMargin>
          <ArrowDetails>
            <Flex flexDirection="row">
              <Text variant="xs">PHOTOS</Text>
            </Flex>
            {photos.length > 0 && (
              <>
                {photos.length === 1 ? (
                  <Text variant="xs" testID="onePhoto">
                    1 photo added
                  </Text>
                ) : (
                  <Text variant="xs" testID="multiplePhotos">
                    {photos.length} photos added
                  </Text>
                )}
              </>
            )}
          </ArrowDetails>
        </ScreenMargin>
        <Spacer y={2} />
      </TouchableOpacity>
      <Separator />
    </>
  )
}

const tracks = {
  deleteCollectedArtwork: (internalID: string, slug: string): DeleteCollectedArtwork => ({
    action: ActionType.deleteCollectedArtwork,
    context_module: ContextModule.myCollectionArtwork,
    context_owner_id: internalID,
    context_owner_slug: slug,
    context_owner_type: OwnerType.myCollectionArtwork,
    platform: "mobile",
  }),
}
