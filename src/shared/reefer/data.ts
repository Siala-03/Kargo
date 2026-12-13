export const BRAND = 'FrostLine Logistics'

export type TruckSize = { tons: number; pallets: number; use: string }

export const TRUCKS: TruckSize[] = [
  { tons: 3, pallets: 6, use: 'City deliveries' },
  { tons: 5, pallets: 8, use: 'Regional runs' },
  { tons: 8, pallets: 12, use: 'Supermarket loads' },
  { tons: 10, pallets: 14, use: 'Cross-border' },
  { tons: 15, pallets: 18, use: 'Bulk produce' },
  { tons: 23, pallets: 33, use: 'Full 40ft reefer' },
]

export type Country = { code: string; name: string; cities: string[] }

export const COUNTRIES: Country[] = [
  {
    code: 'RW',
    name: 'Rwanda',
    cities: [
      'Kigali · Gasabo', 'Kigali · Kicukiro', 'Kigali · Nyarugenge',
      'Bugesera', 'Burera', 'Gakenke', 'Gatsibo', 'Gicumbi', 'Gisagara', 'Huye', 'Kamonyi', 'Karongi',
      'Kayonza', 'Kirehe', 'Muhanga', 'Musanze', 'Ngoma', 'Ngororero', 'Nyabihu', 'Nyagatare', 'Nyamagabe',
      'Nyamasheke', 'Nyanza', 'Nyaruguru', 'Rubavu', 'Ruhango', 'Rulindo', 'Rusizi', 'Rutsiro', 'Rwamagana',
    ],
  },
  { code: 'KE', name: 'Kenya', cities: ['Nairobi', 'Mombasa', 'Kisumu', 'Eldoret'] },
  { code: 'UG', name: 'Uganda', cities: ['Kampala', 'Mbarara', 'Jinja', 'Entebbe'] },
  { code: 'TZ', name: 'Tanzania', cities: ['Dar es Salaam', 'Mwanza', 'Arusha', 'Dodoma'] },
  { code: 'CD', name: 'DRC', cities: ['Goma', 'Bukavu'] },
]

/** Places offered for a quick regional request. */
export const REGIONAL_PLACES = COUNTRIES.flatMap((c) =>
  c.name === 'Rwanda' ? ['Rwanda · Kigali', 'Rwanda · Rubavu', 'Rwanda · Rusizi', 'Rwanda · Nyagatare'] : c.cities.map((city) => `${c.name} · ${city}`)
)

export type Commodity = { id: string; label: string; temp: string }

export const COMMODITIES: Commodity[] = [
  { id: 'produce', label: 'Fresh fruit & vegetables', temp: '+4 to +8 °C' },
  { id: 'dairy', label: 'Dairy products', temp: '+2 to +4 °C' },
  { id: 'meat', label: 'Meat, poultry & fish', temp: '0 to +2 °C' },
  { id: 'frozen', label: 'Frozen goods', temp: '−18 °C or colder' },
  { id: 'pharma', label: 'Pharmaceuticals & vaccines', temp: '+2 to +8 °C' },
  { id: 'flowers', label: 'Cut flowers', temp: '+1 to +4 °C' },
]

export const BORDERS = [
  'Gatuna / Katuna (RW–UG)',
  'Rusumo (RW–TZ)',
  'Rubavu / Goma Grande Barrière (RW–DRC)',
  'Rusizi / Bukavu (RW–DRC)',
  'Malaba (UG–KE)',
  'Busia (UG–KE)',
  'Mombasa Port',
  'Dar es Salaam Port',
  'Kigali International Airport',
]

export type RequestStatus = 'Pending' | 'Confirmed' | 'In transit' | 'Delivered'
export const STATUSES: RequestStatus[] = ['Pending', 'Confirmed', 'In transit', 'Delivered']

/** What dispatch sees of a request. Never sent to customers. */
export type StaffRequest = ServiceRequest & {
  contactName: string
  contactPhone: string
  details: Record<string, unknown>
  createdAt: string
  ratingTags: string[]
  ratingComment?: string
  updatedBy?: string
  updatedAt?: string
}

export type ServiceRequest = {
  ref: string
  kind: 'Reefer' | 'Clearing'
  title: string
  route: string
  detail: string
  date: string
  status: RequestStatus
  rating?: number
  temp?: string
}

export const REQUESTS: ServiceRequest[] = [
  {
    ref: 'FL-24118',
    kind: 'Reefer',
    title: '2 × 10t reefer · Dairy products',
    route: 'Kigali → Kampala',
    detail: 'Pickup 14 Jun, 06:00',
    date: '12 Jun 2025',
    status: 'Pending',
    temp: '+2 to +4 °C',
  },
  {
    ref: 'FL-24097',
    kind: 'Reefer',
    title: '1 × 23t reefer · Frozen goods',
    route: 'Mombasa → Kigali',
    detail: 'Day 3 of 4 · last reading −19.2 °C',
    date: '8 Jun 2025',
    status: 'In transit',
    temp: '−18 °C',
  },
  {
    ref: 'CF-1043',
    kind: 'Clearing',
    title: 'Export clearance · Cut flowers',
    route: 'Kigali International Airport',
    detail: 'Phytosanitary certificate verified',
    date: '6 Jun 2025',
    status: 'Confirmed',
  },
  {
    ref: 'FL-24051',
    kind: 'Reefer',
    title: '3 × 5t reefer · Fresh fruit & vegetables',
    route: 'Musanze → Goma',
    detail: 'Delivered 2 Jun, 15:40',
    date: '31 May 2025',
    status: 'Delivered',
    temp: '+4 to +8 °C',
  },
  {
    ref: 'FL-23988',
    kind: 'Reefer',
    title: '1 × 8t reefer · Meat, poultry & fish',
    route: 'Kigali → Bukavu',
    detail: 'Delivered 24 May, 11:10',
    date: '22 May 2025',
    status: 'Delivered',
    rating: 5,
    temp: '0 to +2 °C',
  },
]
