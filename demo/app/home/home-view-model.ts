import { EventData, Observable } from '@nativescript/core'

import { actions, runAction, runAll } from '../notti-actions'

export class HomeViewModel extends Observable {
  actions = actions
  canRunActions = true

  async onRunAll() {
    if (!this.canRunActions) return
    this.set('canRunActions', false)
    try {
      await runAll()
    } finally {
      this.set('canRunActions', true)
    }
  }

  onAction(args: EventData) {
    const action = (args.object as unknown as { bindingContext: (typeof actions)[number] }).bindingContext
    runAction(action)
  }
}
