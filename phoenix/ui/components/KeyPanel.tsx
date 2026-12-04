'use client'

import { useState } from 'react'
import { DEFAULT_MODEL, PROVIDER_LABEL, keyFor, forgetKey, type KeyConfig, type Provider } from '@/lib/keys'

const KEY_HINT: Record<Provider, string> = {
  anthropic: 'sk-ant-…',
  openai: 'sk-…',
}

const HOST: Record<Provider, string> = {
  anthropic: 'api.anthropic.com',
  openai: 'api.openai.com',
}

/** Provider, model and API key for analysing your own logs. */
export function KeyPanel({ config, onChange }: { config: KeyConfig; onChange: (c: KeyConfig) => void }) {
  const [show, setShow] = useState(false)

  function pickProvider(provider: Provider) {
    if (provider === config.provider) return
    onChange({ ...config, provider, model: DEFAULT_MODEL[provider], apiKey: keyFor(provider) })
  }

  return (
    <div className="bg-bg border border-line rounded-lg p-4 flex flex-col gap-3 text-left">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-ink">Analyse with your own API key</span>
        <div className="flex rounded-md border border-line overflow-hidden shrink-0">
          {(['anthropic', 'openai'] as Provider[]).map(p => (
            <button
              key={p}
              type="button"
              onClick={() => pickProvider(p)}
              className={`px-3 py-1 text-xs font-medium transition-colors ${
                config.provider === p ? 'bg-fire/15 text-fire' : 'text-ink2 hover:text-ink hover:bg-panel2'
              }`}
            >
              {PROVIDER_LABEL[p]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <input
            type={show ? 'text' : 'password'}
            value={config.apiKey}
            onChange={e => onChange({ ...config, apiKey: e.target.value.trim() })}
            placeholder={`${PROVIDER_LABEL[config.provider]} API key (${KEY_HINT[config.provider]})`}
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-panel border border-line rounded-md px-3 py-2 pr-14 text-sm mono text-ink2 focus:outline-none focus:border-line2 placeholder:text-ink3"
          />
          {config.apiKey && (
            <button type="button" onClick={() => setShow(s => !s)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-2xs text-ink3 hover:text-ink2">
              {show ? 'hide' : 'show'}
            </button>
          )}
        </div>
        <input
          value={config.model}
          onChange={e => onChange({ ...config, model: e.target.value.trim() })}
          aria-label="Model"
          spellCheck={false}
          className="w-40 bg-panel border border-line rounded-md px-3 py-2 text-sm mono text-ink2 focus:outline-none focus:border-line2"
        />
      </div>

      <div className="flex items-center justify-between gap-3 text-xs text-ink3">
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={config.remember}
            onChange={e => onChange({ ...config, remember: e.target.checked })}
            className="accent-[var(--fire)]"
          />
          Remember on this device
        </label>
        {config.apiKey && (
          <button type="button" className="hover:text-ink2"
            onClick={() => { forgetKey(config.provider); onChange({ ...config, apiKey: '' }) }}>
            Forget key
          </button>
        )}
      </div>

      <p className="text-xs text-ink3 leading-relaxed">
        Your key stays in this browser and is sent only to {HOST[config.provider]}. Your logs go to the same place.
        Usage is billed to your account. No key? Use <span className="text-ink2">Try demo</span>.
      </p>
    </div>
  )
}
