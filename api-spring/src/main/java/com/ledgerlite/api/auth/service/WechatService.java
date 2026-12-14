package com.ledgerlite.api.auth.service;

import com.ledgerlite.api.common.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Map;

/** 调用微信 jscode2session，用小程序 code 换 openid。 */
@Service
public class WechatService {

    private static final String JSCODE2SESSION_URL =
            "https://api.weixin.qq.com/sns/jscode2session";

    private final String appid;
    private final String secret;
    private final RestClient http = RestClient.create();

    public WechatService(
            @Value("${wx.appid:}") String appid,
            @Value("${wx.secret:}") String secret) {
        this.appid = appid;
        this.secret = secret;
    }

    /**
     * @return 含 openid 的 Map；unionid 可能为 null。
     */
    public Map<String, Object> code2session(String code) {
        if (appid.isBlank() || secret.isBlank()) {
            throw ApiException.badRequest("服务端未配置微信小程序凭据");
        }
        String body;
        try {
            // 微信此接口返回 text/plain，RestClient 无法直接转 Map，先取字符串再解析
            body = http.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https")
                            .host("api.weixin.qq.com")
                            .path("/sns/jscode2session")
                            .queryParam("appid", appid)
                            .queryParam("secret", secret)
                            .queryParam("js_code", code)
                            .queryParam("grant_type", "authorization_code")
                            .build())
                    .retrieve()
                    .body(String.class);
        } catch (Exception e) {
            System.err.println("[wechat] jscode2session failed: " + e);
            throw ApiException.badRequest("微信登录服务暂时不可用");
        }
        Map<String, Object> res;
        try {
            res = new com.fasterxml.jackson.databind.ObjectMapper().readValue(body, Map.class);
        } catch (Exception e) {
            throw ApiException.badRequest("微信登录返回格式异常");
        }
        if (res == null) {
            throw ApiException.unauthorized("微信登录失败：无响应");
        }
        Object err = res.get("errcode");
        if (err != null && ((Number) err).intValue() != 0) {
            throw ApiException.unauthorized("微信登录失败：" + String.valueOf(res.getOrDefault("errmsg", "code 无效")));
        }
        Object openid = res.get("openid");
        if (openid == null || String.valueOf(openid).isBlank()) {
            throw ApiException.unauthorized("微信登录失败：未获取到 openid");
        }
        return res;
    }
}
