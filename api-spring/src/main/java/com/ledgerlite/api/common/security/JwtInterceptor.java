package com.ledgerlite.api.common.security;

import com.ledgerlite.api.common.exception.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/** 解析 Bearer Token，挂到 request attribute，等价于 NestJS JwtAuthGuard */
@Component
public class JwtInterceptor implements HandlerInterceptor {

    public static final String ATTR_USER = "currentUser";

    private final JwtService jwt;

    public JwtInterceptor(JwtService jwt) {
        this.jwt = jwt;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        // 浏览器 CORS 预检请求不带 Token，直接放行，交给 CORS 配置处理
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            throw ApiException.unauthorized("未登录或 Token 缺失");
        }
        String token = header.substring(7);
        try {
            request.setAttribute(ATTR_USER, jwt.verify(token));
            return true;
        } catch (Exception e) {
            throw ApiException.unauthorized("Token 无效或已过期");
        }
    }
}
