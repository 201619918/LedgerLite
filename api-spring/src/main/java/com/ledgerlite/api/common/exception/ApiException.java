package com.ledgerlite.api.common.exception;

import lombok.Getter;

/** 业务异常，携带 HTTP 状态码与错误码，交给全局异常处理器统一渲染 */
@Getter
public class ApiException extends RuntimeException {
    private final int status;
    private final String code;

    public ApiException(int status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public static ApiException badRequest(String message) {
        return new ApiException(400, "BAD_REQUEST", message);
    }

    public static ApiException unauthorized(String message) {
        return new ApiException(401, "UNAUTHORIZED", message);
    }

    public static ApiException forbidden(String message) {
        return new ApiException(403, "HTTP_ERROR", message);
    }

    public static ApiException notFound(String message) {
        return new ApiException(404, "HTTP_ERROR", message);
    }

    public static ApiException conflict(String message) {
        return new ApiException(409, "HTTP_ERROR", message);
    }
}
