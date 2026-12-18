const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8') : '';
const files = {
  migration: 'backend/src/main/resources/db/migration/V3__player_accounts_and_auth.sql',
  entity: 'backend/src/main/java/com/f1draft/account/PlayerAccount.java',
  repository: 'backend/src/main/java/com/f1draft/account/PlayerAccountRepository.java',
  service: 'backend/src/main/java/com/f1draft/account/AuthService.java',
  controller: 'backend/src/main/java/com/f1draft/account/AuthController.java',
  security: 'backend/src/main/java/com/f1draft/security/SecurityConfiguration.java',
  password: 'backend/src/main/java/com/f1draft/security/PasswordConfiguration.java',
  properties: 'backend/src/main/resources/application.properties',
  env: '.env.example'
};
const checks = Object.entries(files).map(([key, file]) => ({ name: `exists: ${file}`, pass: fs.existsSync(path.join(root, file)) }));
const migration = read(files.migration), service = read(files.service), security = read(files.security), props = read(files.properties), controller = read(files.controller), entity = read(files.entity), historical = read('backend/src/main/java/com/f1draft/historical/HistoricalAssetController.java');
checks.push(
  { name: 'case-insensitive unique email index', pass: migration.includes('LOWER(email)') && migration.includes('UNIQUE INDEX') },
  { name: 'career save owner references account', pass: migration.includes('FOREIGN KEY (owner_player_id) REFERENCES player_account(id)') },
  { name: 'passwords are hashed with BCrypt strength 12', pass: read(files.password).includes('new BCryptPasswordEncoder(12)') },
  { name: 'registration password minimum enforced', pass: service.includes('password.length() < 12') },
  { name: 'JWT secret required and minimum length enforced', pass: props.includes('${JWT_SECRET:}') && security.includes('bytes.length < 32') },
  { name: 'JWT expiration and issuer validation', pass: service.includes('expiresAt(now.plusSeconds(ttlSeconds))') && security.includes('createDefaultWithIssuer(issuer)') },
  { name: 'stateless authenticated API policy', pass: security.includes('SessionCreationPolicy.STATELESS') && security.includes('"/api/auth/me", "/api/career-saves", "/api/career-saves/**").authenticated()') },
  { name: 'historical writes require admin role', pass: security.includes('requestMatchers("/api/historical/**").hasRole("ADMIN")') },
  { name: 'frontend does not submit owner ID to register/login', pass: controller.includes('record RegisterRequest') && !controller.includes('UUID ownerId') },
  { name: 'development DB password default removed', pass: !props.includes('f1draft_dev_password') && props.includes('${SPRING_DATASOURCE_PASSWORD:}') },
  { name: 'historical controller uses central CORS policy', pass: !historical.includes('@CrossOrigin') }
);
const result = { stage: 237, audit: 'account-security', passed: checks.filter(c => c.pass).length, total: checks.length, checks };
if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 2));
else { console.log(`Account & Security Audit: ${result.passed}/${result.total} checks passed`); for (const check of checks) console.log(`${check.pass ? 'PASS' : 'FAIL'} ${check.name}`); }
if (checks.some(c => !c.pass)) process.exitCode = 1;
