import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { User } from '../src/models/User.js';
import { UserProfile } from '../src/models/UserProfile.js';
import { UserPreferences } from '../src/models/UserPreferences.js';
import { Company } from '../src/models/Company.js';
import { ItJob } from '../src/models/ItJob.js';
import { GovernmentJob } from '../src/models/GovernmentJob.js';
import { sha256 } from '../src/utils/crypto.js';
import { dateKeyToIstEndOfDay } from '../src/utils/dateEngine.js';

async function runSeed() {
  await connectDatabase();

  const email = 'demo@careersetu.local';
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      name: 'Demo Student (Gujarat CE)',
      email,
      passwordHash: await bcrypt.hash('DemoPass123!', 10),
      role: 'user',
    });
    await UserProfile.create({
      userId: user._id,
      fullName: 'Demo Student (Gujarat CE)',
      city: 'Ahmedabad',
      state: 'Gujarat',
      education: {
        highestCompletedQualification: '12th HSC',
        currentlyPursuingQualification: 'B.E. Computer Engineering',
        degree: 'B.E.',
        branch: 'Computer Engineering',
        university: 'GTU',
        graduationYear: 2027,
        completionStatus: 'PURSUING',
        percentageOrCgpa: 8.4,
      },
      technical: {
        languages: ['Java', 'JavaScript', 'SQL'],
        frameworks: ['Spring Boot', 'React', 'Express.js'],
        databases: ['PostgreSQL', 'MongoDB'],
        devops: ['Docker', 'Linux', 'Git'],
        experienceYears: 0,
        experienceLevel: 'FRESHER',
        projects: [
          {
            title: 'Spring Boot Microservice Demo',
            description: 'REST API with PostgreSQL and Docker',
            technologies: ['Java', 'Spring Boot', 'PostgreSQL', 'Docker'],
          },
        ],
      },
      onboardingCompleted: true,
    });
    await UserPreferences.create({
      userId: user._id,
      preferredRoles: ['Java Developer', 'Backend Developer', 'DevOps Engineer'],
      preferredCities: ['Ahmedabad', 'Gandhinagar', 'Rajkot', 'Remote'],
      workModes: ['ONSITE', 'HYBRID', 'REMOTE'],
      jobTypes: ['INTERNSHIP', 'FULL_TIME'],
    });
  }

  const demoCompany = await Company.findOneAndUpdate(
    { slug: 'demo-gujarat-tech-solutions' },
    {
      name: 'Demo Gujarat Tech Solutions [DEMO]',
      slug: 'demo-gujarat-tech-solutions',
      officialWebsite: 'https://example.com',
      careerPageUrl: 'https://example.com/careers',
      gujaratLocations: ['Ahmedabad', 'Gandhinagar'],
      technologies: ['Java', 'Spring Boot', 'React', 'Docker'],
      verificationStatus: 'UNVERIFIED',
      hiringStatus: 'VERIFIED_HIRING',
      isDemo: true,
    },
    { upsert: true, new: true }
  );

  await ItJob.findOneAndUpdate(
    { sourceId: 'demo-seed', externalVacancyId: 'demo-java-ahm-01' },
    {
      sourceId: 'demo-seed',
      sourceName: 'Demo Seed Data',
      sourceType: 'DEMO',
      externalVacancyId: 'demo-java-ahm-01',
      companyId: demoCompany._id,
      companyName: demoCompany.name,
      title: '[DEMO] Java & Spring Boot Fresher Developer',
      description: 'Demo vacancy for local UI/matching testing only.',
      requiredSkills: ['Java', 'Spring Boot', 'PostgreSQL', 'Git'],
      experienceMinYears: 0,
      experienceMaxYears: 1,
      employmentType: 'FULL_TIME',
      workplaceType: 'ONSITE',
      location: { city: 'Ahmedabad', state: 'Gujarat', country: 'India', raw: 'Ahmedabad, Gujarat' },
      officialApplicationUrl: 'https://example.com/apply/demo-1',
      sourceUrl: 'https://example.com/apply/demo-1',
      verificationStatus: 'UNVERIFIED',
      availabilityStatus: 'ACTIVE',
      contentHash: sha256('demo-java-ahm-01'),
      isDemo: true,
    },
    { upsert: true }
  );

  await GovernmentJob.findOneAndUpdate(
    { recruitmentBoard: 'GSSSB', advertisementNumber: 'DEMO/2026/01', postIdentifier: 'DEMO-CLERK' },
    {
      sourceId: 'demo-seed',
      sourceName: 'Demo Seed Data',
      title: '[DEMO] Junior Clerk & Computer Operator',
      department: 'Demo Gujarat Department',
      recruitmentBoard: 'GSSSB',
      advertisementNumber: 'DEMO/2026/01',
      postIdentifier: 'DEMO-CLERK',
      location: { state: 'Gujarat', districts: ['Ahmedabad', 'Gandhinagar'] },
      educationCriteria: {
        minimumQualification: 'Graduate',
        qualificationTier: 16,
        requiredDegrees: ['Any Graduate'],
        requiresCompletedQualification: true,
        requiredCertificates: ['CCC'],
      },
      ageCriteria: {
        minimumAge: 18,
        maximumAge: 35,
        cutoffDate: '2026-12-31',
      },
      importantDates: {
        applicationStartDate: '2026-12-01',
        applicationEndDate: '2026-12-31',
        applicationEndTimestamp: dateKeyToIstEndOfDay('2026-12-31'),
      },
      officialSourceUrl: 'https://ojas.gujarat.gov.in/',
      verificationStatus: 'UNVERIFIED',
      applicationStatus: 'OPEN',
      recruitmentStage: 'APPLICATION_OPEN',
      contentHash: sha256('DEMO/2026/01'),
      isDemo: true,
    },
    { upsert: true }
  );

  console.log('Demo seed completed (demo@careersetu.local / DemoPass123!)');
  await disconnectDatabase();
}

runSeed().catch((err) => {
  console.error(err);
  process.exit(1);
});
