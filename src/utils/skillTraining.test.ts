import { describe, expect, it } from 'vitest'
import type { Character } from '../types/dnd'
import { cycleSkillTraining, skillTraining, withSkillTraining } from './skillTraining'

const character = {
  proficiencyBonus: 2,
  expertiseSkills: ['Stealth'],
  skills: {
    Stealth: { value: 7, proficient: true },
    Perception: { value: 1, proficient: false },
    Athletics: { value: 4, proficient: true, expertise: true },
  },
} as unknown as Character

describe('skill training on the sheet', () => {
  it('reads expertise from the skill or from expertiseSkills', () => {
    expect(skillTraining(character, 'Stealth')).toBe('expertise')
    expect(skillTraining(character, 'Athletics')).toBe('expertise')
    expect(skillTraining(character, 'Perception')).toBe('none')
  })

  it('adds proficiency, then expertise, and clears both', () => {
    const proficient = withSkillTraining(character, 'Perception', 'proficient')
    expect(proficient.skills.Perception).toMatchObject({ proficient: true, expertise: false, value: 3 })

    const expert = withSkillTraining(proficient, 'Perception', 'expertise')
    expect(expert.skills.Perception.value).toBe(5)
    expect(expert.expertiseSkills).toContain('Perception')

    const cleared = withSkillTraining(expert, 'Perception', 'none')
    expect(cleared.skills.Perception).toMatchObject({ proficient: false, expertise: false, value: 1 })
    expect(cleared.expertiseSkills).not.toContain('Perception')
  })

  it('removes an older expertiseSkills entry without touching the ability bonus', () => {
    const cleared = withSkillTraining(character, 'Stealth', cycleSkillTraining('expertise'))
    expect(cleared.skills.Stealth.value).toBe(3)
    expect(cleared.expertiseSkills).toEqual([])
  })
})
