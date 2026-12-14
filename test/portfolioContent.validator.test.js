import assert from 'node:assert/strict';
import test from 'node:test';
import defaultPortfolioContent from '../src/config/defaultPortfolioContent.js';
import { validatePortfolioContent } from '../src/validators/portfolioContent.validator.js';

test('default portfolio content matches the persisted API contract', () => {
  assert.deepEqual(validatePortfolioContent(defaultPortfolioContent), defaultPortfolioContent);
});

test('rejects unsafe contact and social URLs', () => {
  const content = structuredClone(defaultPortfolioContent);
  content.contactInfo[0].href = 'javascript:alert(1)';

  assert.throws(() => validatePortfolioContent(content), {
    statusCode: 400,
    message: /unsupported URL scheme/
  });
});

test('accepts optional HTTP(S) education institution websites', () => {
  const content = structuredClone(defaultPortfolioContent);
  delete content.education[0].institution_url;
  delete content.education[0].institution_logo_url;

  assert.equal(validatePortfolioContent(content).education[0].institution_url, '');
  assert.equal(validatePortfolioContent(content).education[0].institution_logo_url, '');

  content.education[0].institution_url = 'https://example.edu';
  content.education[0].institution_logo_url = 'https://example.edu/assets/logo.png';
  assert.equal(validatePortfolioContent(content).education[0].institution_url, 'https://example.edu');
  assert.equal(validatePortfolioContent(content).education[0].institution_logo_url, 'https://example.edu/assets/logo.png');
});

test('rejects unsafe education institution logo URLs', () => {
  const content = structuredClone(defaultPortfolioContent);
  content.education[0].institution_logo_url = 'javascript:alert(1)';

  assert.throws(() => validatePortfolioContent(content), {
    statusCode: 400,
    message: /unsupported URL scheme/
  });
});

test('normalizes legacy education types and rejects unsupported types', () => {
  const content = structuredClone(defaultPortfolioContent);
  delete content.education[0].education_type;

  assert.equal(validatePortfolioContent(content).education[0].education_type, 'education');

  content.education[0].education_type = 'university';
  assert.equal(validatePortfolioContent(content).education[0].education_type, 'education');

  content.education[0].education_type = 'bootcamp';
  assert.throws(() => validatePortfolioContent(content), {
    statusCode: 400,
    message: /must be one of/
  });
});

test('normalizes optional education details and validates their lengths', () => {
  const content = structuredClone(defaultPortfolioContent);
  const education = content.education[0];
  delete education.faculty;
  delete education.start_date;
  delete education.end_date;
  delete education.study_duration;
  delete education.gpa;
  delete education.certificate_url;
  delete education.certificate_file_url;
  delete education.certificate_storage_path;
  delete education.learning_skills;

  const normalized = validatePortfolioContent(content).education[0];
  assert.equal(normalized.faculty, '');
  assert.equal(normalized.start_date, '');
  assert.equal(normalized.end_date, '');
  assert.equal(normalized.study_duration, '');
  assert.equal(normalized.gpa, '');
  assert.equal(normalized.learning_skills.length, 0);

  education.faculty = 'Computer Science';
  education.start_date = '2024-09-01';
  education.end_date = '';
  education.study_duration = '4 years';
  education.gpa = '3.8 / 4.0';
  education.certificate_url = 'https://verify.example/certificate';
  education.learning_skills = ['Machine Learning'];
  const updated = validatePortfolioContent(content).education[0];
  assert.equal(updated.faculty, 'Computer Science');
  assert.equal(updated.start_date, '2024-09-01');
  assert.equal(updated.study_duration, '4 years');
  assert.equal(updated.gpa, '3.8 / 4.0');
  assert.equal(updated.certificate_url, 'https://verify.example/certificate');
  assert.deepEqual(updated.learning_skills, ['Machine Learning']);

  education.gpa = 'x'.repeat(51);
  assert.throws(() => validatePortfolioContent(content), {
    statusCode: 400,
    message: /gpa must be a string of at most 50 characters/
  });
});

test('validates education dates and global CV fields', () => {
  const content = structuredClone(defaultPortfolioContent);
  content.profile.cv_url = 'https://files.example/cv.pdf';
  content.profile.cv_storage_path = 'documents/cv/cv.pdf';
  content.education[0].start_date = '2024-09-01';
  content.education[0].end_date = '2024-08-31';

  assert.throws(() => validatePortfolioContent(content), {
    statusCode: 400,
    message: /end_date must not be earlier/
  });

  content.education[0].end_date = '2026-06-30';
  assert.equal(validatePortfolioContent(content).profile.cv_url, 'https://files.example/cv.pdf');

  content.education[0].start_date = '2024-13-40';
  assert.throws(() => validatePortfolioContent(content), {
    statusCode: 400,
    message: /valid date/
  });
});

test('validates optional education years and their order', () => {
  const content = structuredClone(defaultPortfolioContent);
  const education = content.education[0];
  education.start_year = '2024';
  education.end_year = 2028;

  const normalized = validatePortfolioContent(content).education[0];
  assert.equal(normalized.start_year, 2024);
  assert.equal(normalized.end_year, 2028);

  education.end_year = 2023;
  assert.throws(() => validatePortfolioContent(content), {
    statusCode: 400,
    message: /end_year must not be earlier than start_year/
  });

  education.end_year = 2151;
  assert.throws(() => validatePortfolioContent(content), {
    statusCode: 400,
    message: /must be a year between 1900 and 2150/
  });
});

test('rejects unsafe education institution websites', () => {
  const content = structuredClone(defaultPortfolioContent);
  content.education[0].institution_url = 'javascript:alert(1)';

  assert.throws(() => validatePortfolioContent(content), {
    statusCode: 400,
    message: /unsupported URL scheme/
  });
});

test('rejects duplicate record identifiers', () => {
  const content = structuredClone(defaultPortfolioContent);
  content.education[1].id = content.education[0].id;

  assert.throws(() => validatePortfolioContent(content), {
    statusCode: 400,
    message: /ids must be unique/
  });
});
