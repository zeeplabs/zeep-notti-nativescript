<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/notti.png">
    <img src=".github/assets/notti-on-dark.png" alt="Notti" width="280">
  </picture>
</p>

<h1 align="center">Notti for NativeScript</h1>

<p align="center">Receive push notifications, handle taps and show In-App Messages in NativeScript apps for iOS and Android.</p>

<p align="center">
  <a href="#quick-start"><b>Quick start</b></a> ·
  <a href="#platform-setup">Platform setup</a> ·
  <a href="#events">Events</a> ·
  <a href="#api-reference">API reference</a> ·
  <a href="#demo">Demo</a>
</p>

<p align="center">
  <a href="https://github.com/zeeplabs/zeep-notti-nativescript/actions/workflows/ci.yml"><img src="https://github.com/zeeplabs/zeep-notti-nativescript/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <img src="https://img.shields.io/badge/NativeScript-9-3655ce" alt="NativeScript 9">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-b54831" alt="MIT license"></a>
</p>

`nativescript-notti` connects your app to the Notti iOS and Android SDKs. Your TypeScript code decides what happens when a notification arrives or someone taps it. The native SDKs register the device, queue events and render In-App Messages. Apps coming from `react-native-notti` can keep the same API names.

## Quick start

The plugin is in development. Until its first npm release, build a tarball from this repository. Use the Node version in `.nvmrc` and pnpm 10.15.0.

```sh
git clone https://github.com/zeeplabs/zeep-notti-nativescript.git
cd zeep-notti-nativescript
pnpm install --frozen-lockfile
pnpm pack
```

From your NativeScript app, install the tarball. This example assumes the app and plugin checkouts are in the same directory. Use the filename printed by `pnpm pack` if the version changes.

```sh
npm install ../zeep-notti-nativescript/nativescript-notti-0.0.0.tgz
```

In `app.ts`, initialize Notti before `Application.run`. Use the app ID and client key from your Notti dashboard. For a self-hosted backend, pass `{ baseUrl: 'https://notti.example.com' }` as the third argument.

```ts
import { Application } from '@nativescript/core';
import { Notti } from 'nativescript-notti';

Notti.initialize('YOUR_APP_ID', 'YOUR_CLIENT_KEY');

Notti.addEventListener('notificationReceived', ({ title }) => {
  console.log(title ?? 'New notification');
});

Application.run({ moduleName: 'app-root' });
```

To try a first push, complete the platform setup below and call `await Notti.requestPermission()` from an action in your app. Once `Notti.getDeviceId()` returns an ID, send a test notification to that device from Notti with the app in the foreground. The listener above logs its title.

## Platform setup

| | iOS | Android |
| --- | --- | --- |
| NativeScript | Core and iOS runtime 9.x | Core and Android runtime 9.x |
| OS and build requirements | iOS 15+. The NativeScript 9 template targets iOS 16. | `minSdk` 24+, `compileSdk` 34+. Use JDK 17 for the demo. |
| Included by the plugin | CocoaPods `NottiSDK ~> 0.2.0`, with static or dynamic frameworks | Maven Central `br.com.zeeplabs:notti-android:0.2.0`, including Firebase Messaging |

**iOS.** Enable **Push Notifications** on the app identifier and in the app target's signing capabilities. Keep the entitlements in `App_Resources/iOS/app.entitlements` so NativeScript can restore them on rebuild. Configure the APNs key for the same app in Notti. Silent pushes also need **Background Modes → Remote notifications**. The native SDK handles delegate callbacks by default. [Notti iOS setup](https://github.com/zeeplabs/zeep-notti-ios-sdk/tree/0.2.0#capabilities)

**Android.** Register the app's package name in Firebase and configure FCM for that app in Notti. The app owns its `google-services.json` and applies the Google Services Gradle plugin. If the app already uses `@nativescript/firebase-core`, put the file in `App_Resources/Android/src/` and use that plugin's existing Gradle setup. Notti's native dependency supplies its own `FirebaseMessagingService`. [NativeScript Firebase setup](https://docs.nativescript.org/plugins/firebase-core#configure-firebase-for-android) · [Notti Android setup](https://github.com/zeeplabs/zeep-notti-android-sdk/tree/0.2.0#firebase-setup)

## Events

### Handle notification taps

A tap that opens the app can arrive before JavaScript has registered a listener. The native SDK keeps the most recent such tap. Attach the live listener **before** reading the buffered tap, then send both through the same handler. Each tap follows one of these paths. In the example, your app's navigation module opens the inbox once its root view is ready.

```ts
import { Notti, type DeliveredNotificationPayload } from 'nativescript-notti';
import { openInboxWhenReady } from './navigation';

function handleTap({ data }: DeliveredNotificationPayload) {
  if (data.screen === 'inbox') return openInboxWhenReady();
}

const taps = Notti.addEventListener('notificationClicked', handleTap);

async function handleLaunchTap() {
  const tap = await Notti.getInitialNotificationClick();
  if (tap) await handleTap(tap);
}

void handleLaunchTap().catch(console.error);
```

Keep app-wide listeners for the life of the app. For a screen-scoped listener, call `taps.remove()` when the screen is disposed. Repeated removal is safe. If a callback throws or returns a rejected promise, the plugin reports the error through `console.error` and other listeners continue to receive events.

| Event | What your callback receives |
| --- | --- |
| `notificationReceived` | A `DeliveredNotificationPayload`. iOS replays buffered receipts to the first listener. Android delivers new receipts while a listener is attached. |
| `notificationClicked` | A `DeliveredNotificationPayload` for a live tap. `getInitialNotificationClick()` consumes a buffered tap or resolves to `null`. |
| `deviceIdChanged` | The new Notti device ID as a string. |

Both platforms provide `title` and `body` as strings or `null`, and `data` as a string map, empty when the push has no custom data. Use `NotificationPayload` when describing a partial record. Listeners receive the fully populated `DeliveredNotificationPayload`.

### Handle In-App Message actions

The app chooses which links to open. This example opens HTTPS links. For a `deeplink` action, pass a recognized `action.value` to your own router. The SDK handles its permission button, which gives your callback a null action.

```ts
import { Utils } from '@nativescript/core';
import { Notti } from 'nativescript-notti';

Notti.InAppMessages.addClickListener(({ action }) => {
  if (action?.type === 'url' && action.value.startsWith('https://')) {
    Utils.openUrl(action.value);
  }
});
```

## API reference

| Call | Behavior |
| --- | --- |
| `requestPermission()` | Requests OS notification permission. Resolves to `true` when granted or `false` when denied. |
| `login(userId)` / `logout()` | Links or unlinks this device and your application's user ID. |
| `setSubscription(enabled)` | Opts the device in to or out of push notifications. |
| `setLocationSharingEnabled(enabled)` | Enables country targeting. It defaults to off, uses location permission already granted to the app, and clears the synced country when disabled. |
| `getDeviceId()` | Returns the Notti device ID, or `null` until registration assigns one. The device registers with `sdk_name` set to `nativescript`. |
| `trackEvent(name)` | Matches a named event on the device to trigger an In-App Message. |
| `User.addTag(key, value)` / `User.addTags(tags)` | Adds or replaces string tags for Notti Segments. |
| `User.removeTag(key)` / `User.removeTags(keys)` | Removes one or more tags. Batched tag operations skip invalid entries and warn. |
| `User.setEmail(email)` / `User.clearEmail()` | Sets or clears the user's email. Collect it with consent. |
| `User.setPhone(phone)` / `User.clearPhone()` | Sets or clears the user's phone number. Collect it with consent. |

Call these methods on `Notti`. Before initialization, the native SDK retains email, phone and logout for registration. It drops login, tag and subscription changes with a warning, and ignores `trackEvent`. On Android, a permission request made before initialization resolves to `false`.

## Demo

The [NativeScript demo](demo/) calls the public API and logs listener registration, the initial tap and listener removal. To run it from the plugin checkout after installing dependencies, copy the example configuration and choose a platform.

```sh
cp demo/app/config.example.ts demo/app/config.local.ts
cd demo
pnpm exec ns run android
# or
pnpm exec ns run ios
```

At launch the demo initializes Notti, attaches the listeners and reads the initial tap. Tap an individual action to try it, or **Run all actions** to exercise the entire API, including login, logout, contact updates and the permission request. Results appear in the console.

The example configuration has empty keys for exercising the bridge. Fill in your development credentials and platform configuration to test delivery from Notti.

**Optional Mavis inbox.** The example Vue screen maps foreground notifications to `MNotificationCenter`. Give each message a stable `inboxId` in its custom data so a duplicate preserves the original item's read state. The example keeps the inbox in memory while the screen is mounted and removes its listener on disposal. [Example screen](examples/mavis/NotificationInbox.vue) · [Mavis push guide](https://mavis-ui.getcortexlabs.com/guide/push-notifications)

## Development

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm test:package
```

The package check installs the tarball into a clean TypeScript consumer and verifies the platform entries, native files, public types and TypeScript sources embedded in the source maps. With one Android emulator running and the demo set to its example configuration, build the APK and run the device smoke test from the repository root.

```sh
(cd demo && pnpm exec ns build android)
bash scripts/smoke-android.sh demo/platforms/android/app/build/outputs/apk/debug/app-debug.apk
```

The smoke test uses ADB and Python 3 to launch the app, tap **Run all actions** and check the initial tap and listener lifecycle. Use Conventional Commits when contributing. [Development and testing notes](.specs/codebase/TESTING.md)

## License

[MIT](./LICENSE) © Zeep Tecnologia.
