package com.example.backend.iam.security;

import com.example.backend.common.config.RestaurantProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.JwtParser;
import io.jsonwebtoken.Jwts;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;

@Service
@Profile("!health")
public class JwtService {

    private final Clock clock;
    private final Duration lifetime;
    private final SecretKey key;
    private final JwtParser parser;

    public JwtService(RestaurantProperties properties, Clock clock) {
        this.clock = clock;
        var security = properties.security();
        if (security.jwtExpirationHours() < 1) {
            throw new IllegalArgumentException("JWT expiration must be positive");
        }
        this.lifetime = Duration.ofHours(security.jwtExpirationHours());
        byte[] secret = security.jwtSecret().getBytes(StandardCharsets.UTF_8);
        if (secret.length > 0 && secret.length < 32) {
            throw new IllegalArgumentException("JWT secret must contain at least 32 UTF-8 bytes");
        }
        this.key = secret.length == 0 ? Jwts.SIG.HS256.key().build() : new SecretKeySpec(secret, "HmacSHA256");
        this.parser = Jwts.parser()
                .verifyWith(key)
                .sig().clear().add(Jwts.SIG.HS256).and()
                .clock(() -> Date.from(clock.instant()))
                .build();
    }

    public String issue(long userId) {
        Instant now = clock.instant();
        return Jwts.builder()
                .subject(Long.toString(userId))
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(lifetime)))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    public long subject(String token) {
        Claims claims = parser.parseSignedClaims(token).getPayload();
        if (claims.getExpiration() == null) {
            throw new IllegalArgumentException("Invalid token expiration");
        }
        if (!clock.instant().isBefore(claims.getExpiration().toInstant())) {
            throw new TokenExpiredException("Access token has expired");
        }
        long userId = Long.parseLong(claims.getSubject());
        if (userId <= 0) {
            throw new IllegalArgumentException("Invalid token subject");
        }
        return userId;
    }

    public long lifetimeSeconds() {
        return lifetime.toSeconds();
    }

    public static final class TokenExpiredException extends JwtException {
        TokenExpiredException(String message) {
            super(message);
        }
    }
}
