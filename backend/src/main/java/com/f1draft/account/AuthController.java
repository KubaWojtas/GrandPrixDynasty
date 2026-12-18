package com.f1draft.account;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService auth;
    public AuthController(AuthService auth) { this.auth = auth; }
    public record RegisterRequest(@NotBlank @Email @Size(max=254) String email, @NotBlank @Size(min=12,max=72) String password, @NotBlank @Size(min=2,max=40) String displayName) {}
    public record LoginRequest(@NotBlank @Email @Size(max=254) String email, @NotBlank @Size(max=72) String password) {}
    @PostMapping("/register") @ResponseStatus(HttpStatus.CREATED) public AuthService.AuthResult register(@Valid @RequestBody RegisterRequest request) { return auth.register(request.email(), request.password(), request.displayName()); }
    @PostMapping("/login") public AuthService.AuthResult login(@Valid @RequestBody LoginRequest request) { return auth.login(request.email(), request.password()); }
    @GetMapping("/me") public AuthService.AccountView me(@AuthenticationPrincipal Jwt jwt) { return auth.getAccount(UUID.fromString(jwt.getSubject())); }
}
