import {
  Notti,
  type DeliveredNotificationPayload,
  type NotificationPayload,
} from 'nativescript-notti';

// Existing apps can still construct partial payloads and pass their handlers to Notti.
const partial: NotificationPayload = {};
function acceptPartial(payload: NotificationPayload) {
  return payload.title;
}
acceptPartial(partial);
Notti.addEventListener('notificationReceived', acceptPartial);

function readDelivered({ title, body, data }: DeliveredNotificationPayload) {
  const text: (string | null)[] = [title, body];
  const metadata: Record<string, string> = data;
  return { text, metadata };
}
Notti.addEventListener('notificationReceived', (payload) => readDelivered(payload));
Notti.addEventListener('notificationClicked', (payload) => readDelivered(payload));
Notti.addEventListener('deviceIdChanged', (id) => id.toUpperCase());
Notti.getInitialNotificationClick().then((payload) => {
  if (payload) readDelivered(payload);
});
