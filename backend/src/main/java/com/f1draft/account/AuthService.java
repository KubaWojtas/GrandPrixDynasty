package com.f1draft.account;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
    private final PlayerAccountRepository accounts; private final PasswordEncoder passwords; private final JwtEncoder encoder;
    private final String issuer; private final long ttlSeconds; private final String dummyPasswordHash;
    public AuthService(PlayerAccountRepository accounts, PasswordEncoder passwords, JwtEncoder encoder,
                       @Value("${app.security.jwt-issuer}") String issuer, @Value("${app.security.jwt-ttl-seconds:1800}") long ttlSeconds) {
        this.accounts=accounts; this.passwords=passwords; this.encoder=encoder; this.issuer=issuer; this.ttlSeconds=Math.max(300, Math.min(ttlSeconds, 3600)); this.dummyPasswordHash=passwords.encode(UUID.randomUUID().toString());
    }
    @Transactional
    public AuthResult register(String emailInput, String password, String displayNameInput) {
        String email = normalizeEmail(emailInput); String displayName = normalizeDisplayName(displayNameInput); validatePassword(password);
        if (accounts.existsByEmailIgnoreCase(email)) throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        PlayerAccount account = new PlayerAccount(UUID.randomUUID(), email, passwords.encode(password), displayName);
        try { account = accounts.saveAndFlush(account); } catch (DataIntegrityViolationException ex) { throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists"); }
        return issue(account);
    }
    @Transactional(readOnly = true)
    public AuthResult login(String emailInput, String password) {
        String email = normalizeEmail(emailInput);
        PlayerAccount account = accounts.findByEmailIgnoreCase(email).orElse(null);
        if (password == null || (account == null ? !passwords.matches(password, dummyPasswordHash) : !passwords.matches(password, account.getPasswordHash()))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        return issue(account);
    }
    @Transactional(readOnly = true)
    public AccountView getAccount(UUID id) {
        PlayerAccount account = accounts.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account no longer exists"));
        return view(account);
    }
    private AuthResult issue(PlayerAccount account) {
        Instant now = Instant.now(); JwtClaimsSet claims = JwtClaimsSet.builder().issuer(issuer).issuedAt(now).expiresAt(now.plusSeconds(ttlSeconds))
                .subject(account.getId().toString()).claim("email", account.getEmail()).claim("roles", List.of(account.getRole())).build();
        String token = encoder.encode(JwtEncoderParameters.from(org.springframework.security.oauth2.jwt.JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return new AuthResult(token, "Bearer", ttlSeconds, view(account));
    }
    private static String normalizeEmail(String raw) {
        if (raw == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email is required");
        String email = raw.trim().toLowerCase(Locale.ROOT);
        if (email.length() > 254 || !email.matches("^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$".toLowerCase(Locale.ROOT))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid email address is required");
        return email;
    }
    private static String normalizeDisplayName(String raw) {
        if (raw == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Display name is required");
        String value = raw.trim(); if (value.length() < 2 || value.length() > 40 || value.chars().anyMatch(Character::isISOControl)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Display name must be 2–40 characters"); return value;
    }
    private static void validatePassword(String password) {
        if (password == null || password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must be at least 12 characters and no more than 72 UTF-8 bytes");
    }
    private static AccountView view(PlayerAccount a) { return new AccountView(a.getId(), a.getEmail(), a.getDisplayName(), a.getRole(), a.getCreatedAt()); }
    public record AccountView(UUID id, String email, String displayName, String role, Instant createdAt) {}
    public record AuthResult(String accessToken, String tokenType, long expiresIn, AccountView account) {}
}
