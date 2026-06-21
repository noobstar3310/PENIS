import { describe, test, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import AmountPad from './AmountPad'

describe('AmountPad', () => {
  test('renders a numeric amount field defaulting to empty', () => {
    render(<AmountPad />)
    const input = screen.getByLabelText('Amount') as HTMLInputElement
    expect(input.value).toBe('')
    expect(input).toHaveAttribute('inputmode', 'decimal')
  })

  test('accepts typed amounts', () => {
    render(<AmountPad />)
    const input = screen.getByLabelText('Amount') as HTMLInputElement
    fireEvent.change(input, { target: { value: '12.50' } })
    expect(input.value).toBe('12.50')
  })
})
