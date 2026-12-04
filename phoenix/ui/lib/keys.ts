/**
 * Bring-your-own-key settings for analysing your own logs.
 * The key never leaves the browser except in the request to the chosen provider.
 * By default it lives in sessionStorage (gone when the tab closes); "remember"
 * moves it to localStorage on this device.
 */
export type Provider = 'anthropic' | 'openai'

export interface KeyConfig {
  provider: Provider
  model: string
  apiKey: string
  remember: boolean
}

export const DEFAULT_MODEL: Record<Provider, string> = {
  anthropic: 'claude-opus-5-5',
  openai: 'gpt-5',
}

export const PROVIDER_LABEL: Record<Provider, string> = {
  anthropic: 'Claude',
  openai: 'OpenAI',
}

const SETTINGS = 'phoenix_llm_settings'           // provider + model + remember (no key)
const KEY = (p: Provider) => `phoenix_llm_key_${p}`

export function loadKeyConfig(): KeyConfig {
  const fallback: KeyConfig = { provider: 'anthropic', model: DEFAULT_MODEL.anthropic, apiKey: '', remember: false }
  if (typeof window === 'undefined') return fallback
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS) ?? 'null') as Omit<KeyConfig, 'apiKey'> | null
    const provider = s?.provider ?? fallback.provider
    const apiKey = sessionStorage.getItem(KEY(provider)) ?? localStorage.getItem(KEY(provider)) ?? ''
    return { provider, model: s?.model || DEFAULT_MODEL[provider], remember: s?.remember ?? false, apiKey }
  } catch {
    return fallback
  }
}

export function keyFor(provider: Provider): string {
  if (typeof window === 'undefined') return ''
  return sessionStorage.getItem(KEY(provider)) ?? localStorage.getItem(KEY(provider)) ?? ''
}

export function saveKeyConfig(c: KeyConfig) {
  localStorage.setItem(SETTINGS, JSON.stringify({ provider: c.provider, model: c.model, remember: c.remember }))
  sessionStorage.removeItem(KEY(c.provider))
  localStorage.removeItem(KEY(c.provider))
  if (c.apiKey) (c.remember ? localStorage : sessionStorage).setItem(KEY(c.provider), c.apiKey)
}

export function forgetKey(provider: Provider) {
  sessionStorage.removeItem(KEY(provider))
  localStorage.removeItem(KEY(provider))
}
