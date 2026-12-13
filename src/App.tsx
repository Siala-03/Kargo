import React, { useCallback, useEffect, useRef, useState } from 'react'

import { type RatingInput, type RequestInput, createRequest, listRequests, rateRequest } from './api'
import QuickRequest from './screens/QuickRequest'
import CreateProfile from './screens/CreateProfile'
import RequestTrucks from './screens/RequestTrucks'
import ClearingForwarding from './screens/ClearingForwarding'
import MyRequests from './screens/MyRequests'
import BecomePartner from './screens/BecomePartner'
import Dispatch from './screens/Dispatch'
import type { ServiceRequest } from './shared/reefer/data'

const QUICK = 'quick-request'
const PROFILE = 'create-profile'
const TRUCKS = 'request-trucks'
const CLEARING = 'clearing-forwarding'
const REQUESTS = 'my-requests'
const PARTNER = 'become-partner'

/** The size every frame draws at, unless one exports its own. */
export const viewport = 'web'

export const args = {
  signedIn: false,
}

export const argTypes = {
  signedIn: { control: 'boolean' },
}

export const folders = [
  { id: 'public', name: 'Public', screens: ['quick-request', 'create-profile', 'become-partner'] },
  { id: 'customer', name: 'Customer account', screens: ['request-trucks', 'clearing-forwarding', 'my-requests'] },
]

type Props = Partial<typeof args> & { start?: string }

export default function App(props: Props) {
  const isDispatch = window.location.pathname.replace(/\/$/, '') === '/dispatch'
  return isDispatch ? <Dispatch /> : <CustomerApp {...props} />
}

function CustomerApp(props: Props) {
  const { signedIn, start } = { ...args, ...props }
  const [step, setStep] = useState(() => start ?? (signedIn ? TRUCKS : QUICK))
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<ServiceRequest | null>(null)
  const [requests, setRequests] = useState<ServiceRequest[] | null>(null)
  const [loadError, setLoadError] = useState('')

  // Goes up whenever the user submits or leaves a screen, so a submit that
  // finishes after they have left can't pull them back.
  const visit = useRef(0)

  const load = useCallback(() => {
    setLoadError('')
    listRequests().then(setRequests, (e: Error) => setLoadError(e.message))
  }, [])
  useEffect(load, [load])

  const move = (next: string) => {
    visit.current++
    setBusy(false)
    setDone(false)
    setError('')
    setStep(next)
    if (next === REQUESTS) load()
  }
  const go = (key: 'trucks' | 'clearing' | 'requests' | 'profile') =>
    move({ trucks: TRUCKS, clearing: CLEARING, requests: REQUESTS, profile: PROFILE }[key])

  const save = async (input: RequestInput, next: string) => {
    const current = ++visit.current
    setBusy(true)
    setError('')
    try {
      const request = await createRequest(input)
      load()
      if (current !== visit.current) return
      setSaved(request)
      setDone(true)
      setStep(next)
    } catch (e) {
      if (current === visit.current) setError((e as Error).message)
    } finally {
      if (current === visit.current) setBusy(false)
    }
  }

  // Profiles and partner applications are not saved yet: these only show the flow.
  const pretend = (next: string, flag = false) => {
    const current = ++visit.current
    setBusy(true)
    window.setTimeout(() => {
      if (current !== visit.current) return
      setBusy(false)
      setDone(flag)
      setStep(next)
    }, 700)
  }

  const rate = async (ref: string, rating: RatingInput) => {
    const updated = await rateRequest(ref, rating)
    setRequests((list) => list && list.map((r) => (r.ref === ref ? updated : r)))
  }

  const formState = busy ? 'submitting' : 'default'
  const requestCount = requests?.length

  if (step === TRUCKS) {
    return (
      <RequestTrucks
        state={formState}
        error={error}
        requestCount={requestCount}
        onNavigate={go}
        onSubmit={(input) => save(input, REQUESTS)}
      />
    )
  }
  if (step === CLEARING) {
    return (
      <ClearingForwarding
        state={formState}
        error={error}
        requestCount={requestCount}
        onNavigate={go}
        onSubmit={(input) => save(input, REQUESTS)}
      />
    )
  }
  if (step === REQUESTS) {
    return (
      <MyRequests
        requests={requests}
        loadError={loadError}
        submitted={done ? saved : null}
        onRetry={load}
        onRate={rate}
        onNavigate={go}
      />
    )
  }
  if (step === PROFILE) {
    return (
      <CreateProfile
        state={formState}
        onSubmit={() => pretend(TRUCKS)}
        onSignIn={() => move(TRUCKS)}
        onQuickRequest={() => move(QUICK)}
      />
    )
  }
  if (step === PARTNER) {
    return (
      <BecomePartner
        state={busy ? 'submitting' : done ? 'submitted' : 'default'}
        onSubmit={() => pretend(PARTNER, true)}
        onHome={() => move(QUICK)}
        onSignIn={() => move(TRUCKS)}
      />
    )
  }
  return (
    <QuickRequest
      state={busy ? 'submitting' : done ? 'sent' : 'default'}
      error={error}
      reference={saved?.ref}
      onSubmit={(input) => save(input, QUICK)}
      onCreateProfile={() => move(PROFILE)}
      onSignIn={() => move(TRUCKS)}
      onPartner={() => move(PARTNER)}
      onHome={() => move(QUICK)}
    />
  )
}
