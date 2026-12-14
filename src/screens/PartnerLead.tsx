import React, { useState } from 'react'

import { createPartner } from '../api'
import { FLEET_LOADS, TRUCKS, type FleetLoad } from '../shared/reefer/data'
import { Field, inputClass } from '../shared/reefer/Field'
import { Choices, LeadPage } from '../shared/reefer/LeadPage'

const TYPES: { id: 'trucking' | 'clearing'; label: string }[] = [
  { id: 'trucking', label: 'Truck owner' },
  { id: 'clearing', label: 'Clearing agent' },
]

/** For adverts to truck owners and clearing agents. The full application asks for more. */
export default function PartnerLead() {
  const [type, setType] = useState<'trucking' | 'clearing'>('trucking')
  const [load, setLoad] = useState<FleetLoad>('reefer')
  const [sizes, setSizes] = useState<number[]>([])
  const trucking = type === 'trucking'

  return (
    <LeadPage
      title="Truck coming back empty? Get more jobs."
      intro="Join early and we will call you when we have truck or clearing jobs that suit you. Free to join."
      points={[
        { title: 'Truck and clearing jobs', body: 'From importers and exporters in Kigali and the region.' },
        { title: 'You choose', body: 'Accept the jobs that work for you. We take a commission only on completed jobs.' },
        { title: 'Coming next: a free trip and invoice tool', body: 'Early members get it first and help us decide what it does.' },
      ]}
      action="Join early access"
      message="Hello Kagoline, I want to get truck or clearing jobs. My company:"
      next="We will call you to learn about your company and the jobs you want."
      onSend={(value) => {
        const shared = {
          signup: true as const,
          company: value('company'),
          contactName: value('contactName'),
          contactPhone: value('contactPhone'),
        }
        return createPartner(
          trucking ? { ...shared, type: 'trucking', load, sizes, count: Number(value('count')) } : { ...shared, type: 'clearing' }
        )
      }}
    >
      <div className="grid gap-5">
        <Choices label="You are a" options={TYPES} chosen={[type]} onChoose={setType} />
        {trucking && (
          <>
            <Choices label="Your trucks" options={FLEET_LOADS} chosen={[load]} onChoose={setLoad} />
            <Choices
              label="Sizes (choose all you have)"
              options={TRUCKS.map((t) => ({ id: t.tons, label: `${t.tons}t` }))}
              chosen={sizes}
              onChoose={(t) => setSizes((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]))}
            />
          </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {trucking && (
            <Field key="count" label="How many trucks?" className="sm:col-span-2">
              <input name="count" type="number" required min={1} max={500} inputMode="numeric" className={inputClass} />
            </Field>
          )}
          <Field key="company" label="Company" className="sm:col-span-2">
            <input name="company" required maxLength={200} autoComplete="organization" className={inputClass} />
          </Field>
          <Field key="name" label="Your name">
            <input name="contactName" required maxLength={120} autoComplete="name" className={inputClass} />
          </Field>
          <Field key="phone" label="Phone">
            <input name="contactPhone" type="tel" required maxLength={30} autoComplete="tel" placeholder="07XX XXX XXX" className={inputClass} />
          </Field>
        </div>
      </div>
    </LeadPage>
  )
}
