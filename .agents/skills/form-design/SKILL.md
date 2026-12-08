---
name: form-design
description: Build validated, accessible forms using React Hook Form and Zod that preserve user input on recoverable errors.
---

# Form Design

## Activation Conditions
Use for Login, Register, Onboarding, Profile, Agent Configuration, Application Editing, and Calendar Event forms.

## Principles
- Validate client-side with Zod (`@hookform/resolvers/zod`) and display backend validation errors inline.
- Preserve entered values when submissions fail.
- Collect sensitive government eligibility fields optionally with clear explanations.

## Acceptance Criteria & Testing
Form validation tests verify error feedback, submission loading states, and value preservation.
