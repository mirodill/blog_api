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

test('rejects duplicate record identifiers', () => {
  const content = structuredClone(defaultPortfolioContent);
  content.education[1].id = content.education[0].id;

  assert.throws(() => validatePortfolioContent(content), {
    statusCode: 400,
    message: /ids must be unique/
  });
});
