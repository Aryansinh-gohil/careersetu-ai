---
name: career-planning
description: Create practical weekly learning roadmaps and project recommendations aligned with user career goals, skill gaps, and available hours.
---

# Career Planning

## Objective
Generate realistic, personalized weekly career and learning roadmaps grounded in real skill gaps.

## Activation conditions
Activate when users request a career roadmap, weekly study plan, or learning sequence.

## Required context
- Target role, weekly learning hours, confirmed skills, and skill gap insights.

## Available tools
- createCareerPlan
- getSkillInsights

## Execution workflow
1. Identify target role and missing high-priority skills.
2. Organize learning topics into realistic weekly milestones.
3. Suggest practical hands-on portfolio projects.

## Validation rules
Never mark a skill as learned merely because a plan was generated. Avoid unrealistic job or salary guarantees.

## Failure handling
Provide structured fallback roadmap when Gemini is unavailable.

## Output
Return week-by-week plan with topics and project recommendations.
