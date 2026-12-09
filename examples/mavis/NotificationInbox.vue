<script setup lang="ts">
import { onScopeDispose, ref } from 'vue';
import type { MavisNotification } from '@getcortexlabs/mavis-core';
import { MNotificationCenter } from '@getcortexlabs/mavis/vue';
import { Notti } from 'nativescript-notti';

const notifications = ref<MavisNotification[]>([]);
const subscription = Notti.addEventListener('notificationReceived', ({ title, body, data }) => {
  // The sending app supplies this stable ID in its custom push data.
  const id = data.inboxId?.trim();
  if (!id || notifications.value.some((item) => item.id === id)) return;

  notifications.value = [
    { id, title: title?.trim() || 'New notification', description: body ?? '' },
    ...notifications.value,
  ].slice(0, 1000);
});

onScopeDispose(() => subscription.remove());
</script>

<template>
  <MNotificationCenter v-model="notifications" label="Notifications" />
</template>
