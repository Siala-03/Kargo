import React, { useState } from 'react'

import { createCargoLead } from '../api'
import { CARGO_SERVICES, CARGO_TIMES, type CargoService, type Load } from '../shared/reefer/data'
import { Field, inputClass } from '../shared/reefer/Field'
import { Choices, LeadPage } from '../shared/reefer/LeadPage'

/** For adverts to cargo owners. `?need=clearing` leads with customs clearing. */
export default function CargoLead() {
  const [clearingFirst] = useState(() => new URLSearchParams(window.location.search).get('need') === 'clearing')
  const [service, setService] = useState<CargoService>(clearingFirst ? 'clearing' : 'transport')
  const [load, setLoad] = useState<Load>('reefer')

  return (
    <LeadPage
      title={clearingFirst ? 'Customs clearing in Kigali, and a truck if you need one' : 'Reefer trucks and customs clearing, one call'}
      intro="Tell us your cargo and route. We find the truck, handle the paperwork and call you with a price."
      points={[
        { title: 'One contact for the whole trip', body: 'Truck, customs and border handled together.' },
        { title: 'Refrigerated from 3 to 23 tons', body: 'For fresh produce, dairy, meat, flowers and medicine. Ask us about dry cargo too.' },
        { title: 'Trusted partners', body: 'Transport and clearing are done by partner companies we work with.' },
      ]}
      action="Get a price"
      message={`Hello Kagoline, I need ${clearingFirst ? 'customs clearing' : 'a truck'}. My cargo and route:`}
      next="We will call you to confirm the details and give you a price."
      after={
        <a href="/?start=my-requests" className="mt-3 inline-block text-sm font-medium text-brand-text hover:text-brand-ink">
          Follow this request
        </a>
      }
      onSend={(value) =>
        createCargoLead({
          type: 'cargo',
          service,
          load: service === 'clearing' ? undefined : load,
          from: value('from'),
          to: value('to'),
          goods: value('goods'),
          tons: value('tons') ? Number(value('tons')) : undefined,
          when: value('when'),
          contactName: value('contactName'),
          contactPhone: value('contactPhone'),
        })
      }
    >
      <div className="grid gap-5">
        <Choices label="What do you need?" options={CARGO_SERVICES} chosen={[service]} onChoose={setService} />
        {service !== 'clearing' && (
          <Choices
            label="Type of truck"
            options={[
              { id: 'reefer', label: 'Refrigerated' },
              { id: 'dry', label: 'Dry' },
            ]}
            chosen={[load]}
            onChoose={setLoad}
          />
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="From">
            <input name="from" required maxLength={120} placeholder="e.g. KSEZ, Kigali" className={inputClass} />
          </Field>
          <Field label="To">
            <input name="to" required maxLength={120} placeholder="e.g. Mombasa" className={inputClass} />
          </Field>
          <Field label="Cargo">
            <input name="goods" required maxLength={120} placeholder="e.g. Avocados" className={inputClass} />
          </Field>
          <Field label="Weight in tons" optional>
            <input name="tons" type="number" min={0.1} max={5000} step="any" inputMode="decimal" className={inputClass} />
          </Field>
          <Field label="When?" className="sm:col-span-2">
            <select name="when" className={inputClass}>
              {CARGO_TIMES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Your name">
            <input name="contactName" required maxLength={120} autoComplete="name" className={inputClass} />
          </Field>
          <Field label="Phone">
            <input name="contactPhone" type="tel" required maxLength={30} autoComplete="tel" placeholder="07XX XXX XXX" className={inputClass} />
          </Field>
        </div>
      </div>
    </LeadPage>
  )
}
