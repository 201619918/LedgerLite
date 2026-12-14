package com.ledgerlite.api.common.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

/** JWT 签发与解析：payload 与 NestJS 版一致 { sub: 用户ID字符串, phone } */
@Service
public class JwtService {

    private final SecretKey key;
    private final long expiresInMillis;

    public JwtService(
            @Value("${jwt.secret}") String secret,
            @Value("${jwt.expires-in-days:7}") long expiresInDays) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expiresInMillis = expiresInDays * 24 * 60 * 60 * 1000;
    }

    public String sign(Long userId, String phone) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(String.valueOf(userId))
                .claim("phone", phone)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusMillis(expiresInMillis)))
                .signWith(key)
                .compact();
    }

    public AuthUser verify(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
        Long id = Long.parseLong(claims.getSubject());
        String phone = claims.get("phone", String.class);
        return new AuthUser(id, phone);
    }
}
