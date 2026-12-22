import React, { useCallback, useEffect, useRef, useState } from 'react'

import {
  type Customer, type RatingInput, type RequestInput, createPartner, createRequest, currentCustomer, listRequests, rateRequest,
} from './api'
import QuickRequest from './screens/QuickRequest'
import RequestTrucks from './screens/RequestTrucks'
import ClearingForwarding from './screens/ClearingForwarding'
import MyRequests from './screens/MyRequests'
import BecomePartner from './screens/BecomePartner'
import CargoLead from './screens/CargoLead'
import PartnerLead from './screens/PartnerLead'
import Privacy from './screens/Privacy'
import Dispatch from './screens/Dispatch'
import ResetPassword from './screens/ResetPassword'
import { AccountContext, AccountDialog, useAccount } from './shared/reefer/Account'
import type { NavKey } from './shared/reefer/AppShell'
import type { ServiceRequest } from './shared/reefer/data'

const QUICK = 'quick-request'
const TRUCKS = 'request-trucks'
const CLEARING = 'clearing-forwarding'
const REQUESTS = 'my-requests'
const PARTNER = 'become-partner'

/** The size every frame draws at, unless one exports its own. */
export const viewport = 'web'

export const folders = [
  { id: 'public', name: 'Public', screens: ['quick-request', 'become-partner'] },
  { id: 'customer', name: 'Customer', screens: ['request-trucks', 'clearing-forwarding', 'my-requests'] },
]

type Props = { start?: string }

/** Pages with an address of their own. `scripts/build-vercel.mjs` lists them too. */
const PAGES: Record<string, React.ComponentType> = {
  '/dispatch': Dispatch,
  '/cargo': CargoLead,
  '/partners': PartnerLead,
  '/privacy': Privacy,
  '/reset-password': ResetPassword,
}

export default function App(props: Props) {
  const [path, setPath] = useState(window.location.pathname)
  useEffect(() => {
    const onBack = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])
  const Page = PAGES[path.replace(/\/$/, '')]
  return Page ? (
    <Page />
  ) : (
    <WithAccount>
      <CustomerApp {...props} />
    </WithAccount>
  )
}

/** Who is signed in, and the dialog to sign in, sign up or sign out. */
function WithAccount({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>()
  const [dialog, setDialog] = useState<'signin' | 'signup' | null>(null)
  useEffect(() => {
    currentCustomer().then(setCustomer, () => setCustomer(null))
  }, [])
  const close = useCallback(() => setDialog(null), [])
  return (
    <AccountContext.Provider value={{ customer, open: (mode = 'signin') => setDialog(mode) }}>
      {children}
      {dialog && <AccountDialog customer={customer} mode={dialog} onClose={close} onChange={setCustomer} />}
    </AccountContext.Provider>
  )
}

function CustomerApp({ start = QUICK }: Props) {
  const [step, setStep] = useState(start)
  useEffect(() => {
    document.title = 'Kagoline: reefer trucks in Rwanda and East Africa'
  }, [])
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<ServiceRequest | null>(null)
  const [partnerRef, setPartnerRef] = useState('')
  const [requests, setRequests] = useState<ServiceRequest[] | null>(null)
  const [loadError, setLoadError] = useState('')

  // Goes up whenever the user submits or leaves a screen, so a submit that
  // finishes after they have left can't pull them back.
  const visit = useRef(0)

  const load = useCallback(() => {
    setLoadError('')
    listRequests().then(setRequests, (e: Error) => setLoadError(e.message))
  }, [])
  // Again whenever someone signs in or out. Without an account context, as soon as the screen shows.
  const account = useAccount()
  const customer = account ? account.customer : null
  useEffect(() => {
    if (customer !== undefined) load()
  }, [customer, load])

  const move = (next: string) => {
    visit.current++
    setBusy(false)
    setDone(false)
    setError('')
    setStep(next)
    if (next === REQUESTS) load()
  }
  const go = (key: NavKey) => move({ home: QUICK, trucks: TRUCKS, clearing: CLEARING, requests: REQUESTS }[key])

  const submit = async (send: () => Promise<() => void>) => {
    const current = ++visit.current
    setBusy(true)
    setError('')
    try {
      const finish = await send()
      if (current !== visit.current) return
      finish()
      setDone(true)
    } catch (e) {
      if (current === visit.current) setError((e as Error).message)
    } finally {
      if (current === visit.current) setBusy(false)
    }
  }

  const save = (input: RequestInput, next: string) =>
    submit(async () => {
      const request = await createRequest(input)
      load()
      return () => {
        setSaved(request)
        setStep(next)
      }
    })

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
  if (step === PARTNER) {
    return (
      <BecomePartner
        state={busy ? 'submitting' : done ? 'submitted' : 'default'}
        error={error}
        reference={partnerRef}
        onSubmit={(input) =>
          submit(async () => {
            const { ref } = await createPartner(input)
            return () => setPartnerRef(ref)
          })
        }
        onHome={() => move(QUICK)}
        onRequests={() => move(REQUESTS)}
      />
    )
  }
  return (
    <QuickRequest
      state={busy ? 'submitting' : done ? 'sent' : 'default'}
      error={error}
      reference={saved?.ref}
      onSubmit={(input) => save(input, QUICK)}
      onFullForm={() => move(TRUCKS)}
      onRequests={() => move(REQUESTS)}
      onPartner={() => move(PARTNER)}
      onHome={() => move(QUICK)}
    />
  )
}
