export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? ''

export const API_ENDPOINTS = Object.freeze({
  me: '/me',
  channels: {
    info: '/channels/info',
  },
  account: {
    unlinkTwitch: '/account/twitch/unlink',
  },
  bot: {
    permissions: '/bot/permissions',
  },
  giveaways: {
    mine: '/giveaways/mine',
    joined: '/giveaways/joined',
    create: '/giveaways',
    byId: (id: number) => `/giveaways/${id}`,
    participants: (id: number) => `/giveaways/${id}/participants`,
    winners: (id: number) => `/giveaways/${id}/winners`,
    finish: (id: number) => `/giveaways/${id}/finish`,
    participation: (id: number) => `/giveaways/${id}/participation`,
    check: (id: number, step: 'telegram' | 'twitch') => `/giveaways/${id}/checks/${step}`,
    twitchLink: (id: number) => `/giveaways/${id}/twitch`,
    image: (id: number) => `/giveaways/${id}/image`,
    publish: (id: number) => `/giveaways/${id}/publish`,
    extraLink: (id: number) => `/giveaways/${id}/extra-link`,
  },
})
