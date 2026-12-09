// Option lists shared by the questions, the answer boundary and the answer fields. No imports: safe from any module.
import type { Loose } from '../types'
export const STANDING_OPTIONS = ['I signed cheques or a trust receipt for it', 'I could lose the car, the home or a service', 'Neither']
/** Where cheques and trust receipts carry no special legal risk: is it secured on something you own? */
export const SECURED_OPTIONS = ['I could lose the car, the home or a service', 'Neither']
export const SCHEDULE_OPTIONS = ['Every month', 'Every week', 'Once a year', 'Just once']
/** What money sent to family can cover (normalize.js SUPPORT_COVERS), with the label shown. */
export const SUPPORT_OPTIONS = [{ key: 'medicine', label: 'Medicine or doctors' }, { key: 'loan', label: 'A debt or instalment', aliases: ['A loan or instalment'] }, { key: 'school', label: 'School' }, { key: 'rent', label: 'Rent' }, { key: 'bills', label: 'Bills' }, { key: 'food', label: 'Food' }, { key: 'none', label: 'None of these' }]
/** Upcoming events and the record each becomes. */
export const EVENTS: Loose = {
  baby: { label: 'A baby', domain: 'irregular', cat: 'family.children', ask: 'For the baby: roughly what will the birth and the first things cost, and when is it due?' },
  wedding: { label: 'A wedding', domain: 'goals', ask: 'For the wedding: roughly what will it cost, and when is it?' },
  move: { label: 'A move', domain: 'irregular', cat: 'housing.maintenance', ask: 'For the move: what will it cost (deposit, transport, furniture), and when?' },
  job: { label: 'A new job', domain: 'incomes', ask: 'For the new job: what will it pay, how often, and from when?' },
  school: { label: 'A child starting school', domain: 'irregular', cat: 'education.school', ask: 'For school: what are the first fees and things to buy, and when are they due?' },
}
export const EVENT_OPTIONS = [...Object.entries<Loose>(EVENTS).map(([key, e]) => ({ key, label: e.label })), { key: 'none', label: 'None' }]
