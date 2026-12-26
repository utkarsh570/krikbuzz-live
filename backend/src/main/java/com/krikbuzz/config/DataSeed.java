package com.krikbuzz.config;

import com.krikbuzz.entity.Match;
import com.krikbuzz.entity.User;
import com.krikbuzz.repo.MatchRepository;
import com.krikbuzz.repo.UserRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class DataSeed implements ApplicationRunner {
    private final UserRepository users;
    private final MatchRepository matches;
    private final PasswordEncoder encoder;

    public DataSeed(UserRepository users, MatchRepository matches, PasswordEncoder encoder) {
        this.users = users; this.matches = matches; this.encoder = encoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (users.findByEmailIgnoreCase("admin@krikbuzz.com").isEmpty()) {
            users.save(new User("admin", "admin@krikbuzz.com",
                    encoder.encode("password123"), "Admin", "admin"));
        }
        if (matches.findById("demo").isEmpty()) {
            matches.save(new Match("demo", "India vs Australia - Live T20", "India", "Australia"));
        }
    }
}
