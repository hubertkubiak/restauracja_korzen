import { apiOrigin } from './api-origin';

describe('apiOrigin', () => {
  it.each([
    ['', 'http://localhost:3000'],
    ['korzen-api:3000', 'http://korzen-api:3000'],
    ['http://api:3000', 'http://api:3000'],
    ['https://api.example.com', 'https://api.example.com'],
  ])('resolves %j to %s', (value, expected) => {
    expect(apiOrigin(value)).toBe(expected);
  });
});
