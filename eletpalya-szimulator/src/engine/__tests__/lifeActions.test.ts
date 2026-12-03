import { describe, expect, it } from 'vitest'
import { CASINO_ADDICTION_FLAG, CASINO_MAX_BET_HUF, CASINO_MIN_BET_HUF } from '../../config/casino'
import { HOUSING_COST_RATIO } from '../../config/housing'
import { CAR_PURCHASE_PRICE_HUF } from '../../config/lifestyle'
import { MAX_SKILL_LEVEL } from '../../config/skills'
import {
  bidForContractAction,
  buyCarAction,
  buyClothesAction,
  buyPhoneAction,
  changeHousingAction,
  doctorCheckupAction,
  exerciseAction,
  hobbyOutingAction,
  obtainDrivingLicenseAction,
  playCasinoAction,
  quitCorporateCareerAction,
  requestRaiseAction,
  sellCarAction,
  soleTraderMarketingAction,
  speculativeInvestAction,
  startCorporateCareerAction,
  startSideGigAction,
  stopSideGigAction,
  studyLanguageAction,
  studyManagementAction,
  studyProgrammingAction,
  studySalesAction,
  takePersonalLoanAction,
  toggleGymMembershipAction,
  travelTripAction,
  workOvertimeAction,
} from '../actions'
import { startSoleTrader } from '../trade'
import { initialState, type GameState } from '../state'

function freshState(): GameState {
  return initialState({ netMonthlyIncomeHuf: 280_000, weeklyHours: 20, startingSavingsHuf: 10_000_000, monthsUntilGraduation: 0 })
}

describe('changeHousingAction', () => {
  it('rescales livingCostHuf by the mode ratio relative to baseRentHuf', () => {
    const state = freshState()
    const result = changeHousingAction(state, 'alberlet_lakotarssal')
    expect(result.housing.mode).toBe('alberlet_lakotarssal')
    expect(result.livingCostHuf).toBeCloseTo(state.baseRentHuf * HOUSING_COST_RATIO.alberlet_lakotarssal, 6)
  })

  it('going "szuloknel" makes living cost zero', () => {
    const result = changeHousingAction(freshState(), 'szuloknel')
    expect(result.livingCostHuf).toBe(0)
  })

  it('refuses kollégium once graduated', () => {
    let state = freshState()
    state = { ...state, monthsUntilGraduation: 0 }
    expect(changeHousingAction(state, 'kollegium')).toBe(state)
  })

  it('allows kollégium while still a student', () => {
    const state = { ...freshState(), monthsUntilGraduation: 6 }
    const result = changeHousingAction(state, 'kollegium')
    expect(result.housing.mode).toBe('kollegium')
  })
})

describe('requestRaiseAction / quitCorporateCareerAction / workOvertimeAction', () => {
  it('is a no-op without an active corporate career', () => {
    const state = freshState()
    expect(requestRaiseAction(state)).toBe(state)
    expect(quitCorporateCareerAction(state)).toBe(state)
  })

  it('can succeed and raise the gross wage, consuming energy either way', () => {
    let state = startCorporateCareerAction(freshState())
    state = { ...state, corporateCareer: { ...state.corporateCareer!, performanceScore: 100 } }
    const wageBefore = state.corporateCareer!.grossWageHuf
    let sawRaise = false
    for (let seed = 1; seed < 50 && !sawRaise; seed++) {
      const result = requestRaiseAction({ ...state, rngState: seed })
      expect(result.player.energy).toBeLessThan(state.player.energy)
      if (result.corporateCareer!.grossWageHuf > wageBefore) sawRaise = true
    }
    expect(sawRaise).toBe(true)
  })

  it('quitting marks the career as unemployed', () => {
    const state = startCorporateCareerAction(freshState())
    const result = quitCorporateCareerAction(state)
    expect(result.corporateCareer!.isUnemployed).toBe(true)
    expect(result.career.netMonthlyIncomeHuf).toBe(0)
  })

  it('overtime adds cash and costs energy', () => {
    const state = freshState()
    const result = workOvertimeAction(state)
    expect(result.finances.cash).toBeGreaterThan(state.finances.cash)
    expect(result.player.energy).toBeLessThan(state.player.energy)
  })
})

describe('startSideGigAction / stopSideGigAction', () => {
  it('caps the hours at the gig definition maximum', () => {
    const result = startSideGigAction(freshState(), 'korrepetalas', 999)
    expect(result.sideGig?.hoursPerWeek).toBeLessThan(999)
    expect(result.sideGig?.type).toBe('korrepetalas')
  })

  it('refuses futár without a driving license', () => {
    const state = freshState()
    expect(startSideGigAction(state, 'futar', 10)).toBe(state)
  })

  it('allows futár once the license is obtained', () => {
    const state = { ...freshState(), skills: { ...freshState().skills, drivingLicense: true } }
    const result = startSideGigAction(state, 'futar', 10)
    expect(result.sideGig?.type).toBe('futar')
  })

  it('stopSideGigAction clears it', () => {
    const withGig = startSideGigAction(freshState(), 'online_elado', 5)
    expect(stopSideGigAction(withGig).sideGig).toBeUndefined()
  })
})

describe('skill study actions', () => {
  it('raises the level by one and charges the cost', () => {
    const state = freshState()
    const result = studyLanguageAction(state)
    expect(result.skills.languageLevel).toBe(1)
    expect(result.finances.cash).toBeLessThan(state.finances.cash)
  })

  it('never exceeds MAX_SKILL_LEVEL', () => {
    let state = freshState()
    for (let i = 0; i < MAX_SKILL_LEVEL + 3; i++) {
      state = studySalesAction(state)
    }
    expect(state.skills.salesLevel).toBe(MAX_SKILL_LEVEL)
  })

  it('refuses without enough cash', () => {
    const poor = { ...freshState(), finances: { ...freshState().finances, cash: 0 } }
    expect(studyManagementAction(poor)).toBe(poor)
    expect(studyProgrammingAction(poor)).toBe(poor)
  })

  it('obtaining a driving license is a one-time purchase', () => {
    const state = freshState()
    const result = obtainDrivingLicenseAction(state)
    expect(result.skills.drivingLicense).toBe(true)
    expect(obtainDrivingLicenseAction(result)).toBe(result)
  })
})

describe('lifestyle actions', () => {
  it('buyCarAction (cash) deducts the full price', () => {
    const state = freshState()
    const result = buyCarAction(state, 'cash')
    expect(result.lifestyle.hasCar).toBe(true)
    expect(result.finances.cash).toBeCloseTo(state.finances.cash - CAR_PURCHASE_PRICE_HUF, 6)
  })

  it('buyCarAction (loan) adds a personal loan instead of paying upfront', () => {
    const state = freshState()
    const result = buyCarAction(state, 'loan')
    expect(result.finances.cash).toBe(state.finances.cash)
    expect(result.loans).toHaveLength(1)
    expect(result.loans[0].ownerType).toBe('personal')
  })

  it('buyCarAction (lease) just flags the car, no upfront cost or loan', () => {
    const state = freshState()
    const result = buyCarAction(state, 'lease')
    expect(result.finances.cash).toBe(state.finances.cash)
    expect(result.loans).toHaveLength(0)
    expect(result.lifestyle.carFinancing).toBe('lease')
  })

  it('sellCarAction clears the car flag', () => {
    const withCar = buyCarAction(freshState(), 'cash')
    expect(sellCarAction(withCar).lifestyle.hasCar).toBe(false)
  })

  it('toggleGymMembershipAction flips the flag', () => {
    const state = freshState()
    const toggled = toggleGymMembershipAction(state)
    expect(toggled.lifestyle.gymMembership).toBe(true)
    expect(toggleGymMembershipAction(toggled).lifestyle.gymMembership).toBe(false)
  })

  it('buyPhoneAction/buyClothesAction cost money and raise relationship slightly', () => {
    const state = freshState()
    const phone = buyPhoneAction(state)
    expect(phone.finances.cash).toBeLessThan(state.finances.cash)
    expect(phone.player.relationship).toBeGreaterThanOrEqual(state.player.relationship)
    const clothes = buyClothesAction(state)
    expect(clothes.finances.cash).toBeLessThan(state.finances.cash)
  })

  it('hobbyOutingAction/travelTripAction raise both energy and relationship', () => {
    const state = { ...freshState(), player: { energy: 50, relationship: 50 } }
    const hobby = hobbyOutingAction(state)
    expect(hobby.player.energy).toBeGreaterThan(50)
    expect(hobby.player.relationship).toBeGreaterThan(50)
    const trip = travelTripAction(state)
    expect(trip.player.energy).toBeGreaterThan(hobby.player.energy)
  })
})

describe('health actions', () => {
  it('exerciseAction raises fitness and costs energy', () => {
    const state = freshState()
    const result = exerciseAction(state)
    expect(result.health.fitnessLevel).toBeGreaterThan(state.health.fitnessLevel)
    expect(result.player.energy).toBeLessThan(state.player.energy)
  })

  it('doctorCheckupAction raises fitness and costs money', () => {
    const state = freshState()
    const result = doctorCheckupAction(state)
    expect(result.health.fitnessLevel).toBeGreaterThan(state.health.fitnessLevel)
    expect(result.finances.cash).toBeLessThan(state.finances.cash)
  })
})

describe('takePersonalLoanAction', () => {
  it('credits cash and records a personal, property-less loan', () => {
    const state = freshState()
    const result = takePersonalLoanAction(state, 3_000_000)
    expect(result.finances.cash).toBeCloseTo(state.finances.cash + 3_000_000, 6)
    expect(result.loans[0].ownerType).toBe('personal')
    expect(result.loans[0].propertyId).toBeUndefined()
  })
})

describe('speculativeInvestAction', () => {
  it('either doubles-ish the bet or loses it entirely, never both', () => {
    const state = freshState()
    let sawWin = false
    let sawLoss = false
    for (let seed = 1; seed < 100; seed++) {
      const result = speculativeInvestAction({ ...state, rngState: seed }, 500_000)
      if (result.finances.cash > state.finances.cash) sawWin = true
      if (result.finances.cash < state.finances.cash - 400_000) sawLoss = true
    }
    expect(sawWin).toBe(true)
    expect(sawLoss).toBe(true)
  })
})

describe('playCasinoAction', () => {
  it('refuses a bet below the minimum, and caps one above the maximum', () => {
    const state = freshState()
    expect(playCasinoAction(state, 1)).toBe(state)

    const huge = playCasinoAction(state, CASINO_MAX_BET_HUF * 100)
    const betApplied = Math.abs(state.finances.cash - huge.finances.cash)
    expect(betApplied).toBeLessThanOrEqual(CASINO_MAX_BET_HUF * 2.1) // payout multiplier headroom
  })

  it('never lets the bet exceed available cash', () => {
    const poor = { ...freshState(), finances: { ...freshState().finances, cash: CASINO_MIN_BET_HUF - 1 } }
    expect(playCasinoAction(poor, CASINO_MIN_BET_HUF)).toBe(poor)
  })

  it('increments casinoPlaysCount and can eventually set the addiction flag', () => {
    let state = freshState()
    let sawAddictionFlag = false
    for (let i = 0; i < 400; i++) {
      state = playCasinoAction(state, CASINO_MIN_BET_HUF)
      if (state.eventFlags.includes(CASINO_ADDICTION_FLAG)) {
        sawAddictionFlag = true
        break
      }
    }
    expect(state.casinoPlaysCount).toBeGreaterThan(0)
    expect(sawAddictionFlag).toBe(true)
  })
})

describe('bidForContractAction / soleTraderMarketingAction', () => {
  function soleTraderState(reputationScore: number): GameState {
    const state = freshState()
    return { ...state, trade: { ...startSoleTrader('villanyszerelo', true, 5_000), reputationScore } }
  }

  it('bidForContractAction requires high reputation and sometimes pays off', () => {
    const lowRep = soleTraderState(40)
    expect(bidForContractAction(lowRep)).toBe(lowRep)

    let sawBonus = false
    for (let seed = 1; seed < 50 && !sawBonus; seed++) {
      const result = bidForContractAction({ ...soleTraderState(90), rngState: seed })
      if (result.finances.cash > soleTraderState(90).finances.cash) sawBonus = true
    }
    expect(sawBonus).toBe(true)
  })

  it('soleTraderMarketingAction spends cash to raise reputation', () => {
    const state = soleTraderState(50)
    const result = soleTraderMarketingAction(state, 500_000)
    expect(result.finances.cash).toBeLessThan(state.finances.cash)
    expect(result.trade?.stage === 'vallalkozo' ? result.trade.reputationScore : 0).toBeGreaterThan(50)
  })

  it('is a no-op without an active sole-trader track', () => {
    const state = freshState()
    expect(soleTraderMarketingAction(state, 500_000)).toBe(state)
  })
})
