package com.krikbuzz.service;

import com.krikbuzz.dto.AuthDtos;
import com.krikbuzz.entity.User;
import com.krikbuzz.repo.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;
import java.util.UUID;

@Service
public class AuthService {
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.users = users; this.passwordEncoder = passwordEncoder; this.jwtService = jwtService;
    }

    @Transactional
    public AuthDtos.AuthResponse signup(String email, String password, String name) {
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        if (users.findByEmailIgnoreCase(normalized).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }
        User user = new User(UUID.randomUUID().toString(), normalized,
                passwordEncoder.encode(password), name.trim(), "fan");
        users.save(user);
        return response(user);
    }

    public AuthDtos.AuthResponse login(String email, String password) {
        User user = users.findByEmailIgnoreCase(email.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));
        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }
        return response(user);
    }

    private AuthDtos.AuthResponse response(User user) {
        AuthDtos.UserResponse u = new AuthDtos.UserResponse(user.getId(), user.getEmail(), user.getName(), user.getRole());
        return new AuthDtos.AuthResponse(jwtService.generate(user), u);
    }
}
