import appJsonFile from "../../../app.json"
import echoLaunchJsonFile from "../../../ios/Artsy/App/EchoNew.json"
import type { Echo } from "app/store/config/EchoModel"

type AppConfig = {
  appName: string
  version: string
  expoReleaseNameBase: string
  expoDist: string
}

export const appJson = () => appJsonFile as AppConfig
export const echoLaunchJson = (): Echo => echoLaunchJsonFile
