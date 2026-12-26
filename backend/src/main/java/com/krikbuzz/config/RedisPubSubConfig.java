package com.krikbuzz.config;

import com.krikbuzz.websocket.MatchWebSocketHandler;
import io.lettuce.core.RedisURI;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisPassword;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;

@Configuration
@ConditionalOnExpression("'${app.redis.url:}'.length() > 0")
public class RedisPubSubConfig {
    @Bean
    public LettuceConnectionFactory redisConnectionFactory(@Value("${app.redis.url}") String redisUrl) {
        RedisURI uri = RedisURI.create(redisUrl);
        RedisStandaloneConfiguration server = new RedisStandaloneConfiguration(uri.getHost(), uri.getPort());
        if (uri.getUsername() != null && !uri.getUsername().isBlank()) {
            server.setUsername(uri.getUsername());
        }
        if (uri.getPassword() != null && uri.getPassword().length > 0) {
            server.setPassword(RedisPassword.of(new String(uri.getPassword())));
        }
        server.setDatabase(uri.getDatabase());
        var client = org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration.builder();
        if (uri.isSsl()) client.useSsl();
        return new LettuceConnectionFactory(server, client.build());
    }

    @Bean
    public StringRedisTemplate stringRedisTemplate(LettuceConnectionFactory factory) {
        return new StringRedisTemplate(factory);
    }

    @Bean
    public RedisMessageListenerContainer redisMessageListenerContainer(
            LettuceConnectionFactory factory, MatchWebSocketHandler handler) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(factory);
        container.addMessageListener(handler, new ChannelTopic(MatchWebSocketHandler.REDIS_CHANNEL));
        return container;
    }
}
