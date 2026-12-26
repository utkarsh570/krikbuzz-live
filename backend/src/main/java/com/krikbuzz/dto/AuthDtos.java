package com.krikbuzz.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public class AuthDtos {
    public record SignupRequest(@Email @NotBlank String email, @NotBlank String password, @NotBlank String name) {}
    public record LoginRequest(@Email @NotBlank String email, @NotBlank String password) {}
    public record UserResponse(String id, String email, String name, String role) {}
    public record AuthResponse(String token, UserResponse user) {}
}
