// Nyugdíj: a 65 éves nyugdíjkorhatár (economy.ts RETIREMENT_AGE) után a
// "fő állás" jövedelmet nyugdíj váltja fel. A valós magyar formula
// (szolgálati idő + járulékalap alapú, degresszív sávokkal) helyett egy
// egyszerűsített közelítés: az élethosszig tartó átlagos havi
// munkajövedelem egy, a ledolgozott évekkel arányos helyettesítési
// rátája, egy teljes (40 éves) pályára normálva.
export const PENSION_REPLACEMENT_RATE_FOR_FULL_CAREER = 0.6
export const PENSION_FULL_CAREER_YEARS = 40
