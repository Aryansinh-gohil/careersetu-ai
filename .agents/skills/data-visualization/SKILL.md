---
name: data-visualization
description: Render honest, accessible Recharts visualizations for application status, location distribution, and skill demand grounded in real database records.
---

# Data Visualization

## Activation Conditions
Use on Overview Analytics and Skill Intelligence pages.

## Principles
- Use `ResponsiveContainer` with clear axes, units, and accessible palette.
- Render meaningful empty states when sample sizes are zero; never show fabricated charts.

## Acceptance Criteria & Testing
Charts resize cleanly and fall back gracefully when database counts are empty.
