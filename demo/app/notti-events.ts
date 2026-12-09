import { Notti, type DeliveredNotificationPayload, type EventSubscription } from 'nativescript-notti'

const log = (message: string) => console.log(`[notti-demo] ${message}`)

// Logs field names only: payloads may carry personal data.
const describe = (payload: DeliveredNotificationPayload | null) =>
  payload ? `{ title: ${payload.title === null ? 'null' : 'set'}, data keys: [${Object.keys(payload.data).join(', ')}] }` : 'null'

let subscriptions: EventSubscription[] = []

export function addListeners() {
  if (subscriptions.length > 0) return
  try {
    subscriptions.push(
      Notti.addEventListener('notificationClicked', (p) => log(`notificationClicked ${describe(p)}`))
    )
    subscriptions.push(
      Notti.addEventListener('notificationReceived', (p) => log(`notificationReceived ${describe(p)}`))
    )
    subscriptions.push(Notti.addEventListener('deviceIdChanged', () => log('deviceIdChanged')))
    subscriptions.push(
      Notti.InAppMessages.addClickListener((click) => log(`inAppClick action: ${click.action?.type ?? 'null'}`))
    )
  } catch (error) {
    removeListeners()
    throw error
  }
  log(`listeners added (${subscriptions.length})`)
}

export function removeListeners() {
  subscriptions.forEach((subscription) => {
    subscription.remove()
    subscription.remove() // idempotent (EVT-02)
  })
  log(`listeners removed (${subscriptions.length})`)
  subscriptions = []
}

/** Start live delivery before consuming the tap buffered at launch. */
export async function startEvents() {
  addListeners()
  log(`getInitialNotificationClick -> ${describe(await Notti.getInitialNotificationClick())}`)
}
