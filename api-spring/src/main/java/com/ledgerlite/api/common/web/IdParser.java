package com.ledgerlite.api.common.web;

import com.ledgerlite.api.common.exception.ApiException;

/** 路径雪花 ID 解析，与 NestJS BigIntPipe 等价：只接受纯数字 */
public final class IdParser {
    private IdParser() {}

    public static Long parse(String value) {
        if (value == null || !value.matches("\\d+")) {
            throw ApiException.badRequest("ID 必须是纯数字");
        }
        try {
            return Long.parseLong(value);
        } catch (NumberFormatException e) {
            throw ApiException.badRequest("ID 超出范围");
        }
    }
}
