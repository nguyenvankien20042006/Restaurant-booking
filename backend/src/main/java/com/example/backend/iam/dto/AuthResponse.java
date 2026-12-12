package com.example.backend.iam.dto;

public record AuthResponse(String token, String tokenType, long expiresIn, UserResponse user) {}
