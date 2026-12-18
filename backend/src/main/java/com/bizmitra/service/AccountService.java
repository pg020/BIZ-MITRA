package com.bizmitra.service;

import com.bizmitra.config.AppProperties;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.repository.FounderProfileRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import java.time.Duration;

/** Deletes an account: first all data in this database, then the Supabase sign-in when a service role key is set. */
@Service
public class AccountService {

    private static final Logger log = LoggerFactory.getLogger(AccountService.class);

    private final FounderProfileRepository profiles;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final AppProperties props;
    private final RestClient http;

    public AccountService(FounderProfileRepository profiles, JdbcTemplate jdbc, TransactionTemplate tx,
                          AppProperties props, RestClient.Builder builder) {
        this.profiles = profiles;
        this.jdbc = jdbc;
        this.tx = tx;
        this.props = props;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(10));
        this.http = builder.requestFactory(factory).build();
    }

    /** @return true when the sign-in itself is gone too, false when only the data was deleted. */
    public boolean delete(FounderProfile profile) {
        tx.executeWithoutResult(status -> {
            // shared prices stay useful to others, without the link to this person
            jdbc.update("update supplier_prices set submitted_by = null where submitted_by = ?", profile.getId());
            jdbc.update("update suppliers set created_by = null where created_by = ?", profile.getId());
            profiles.deleteById(profile.getId());   // projects, chats, plans, tasks and blueprints cascade
        });
        return removeSignIn(profile.getSupabaseUserId());
    }

    private boolean removeSignIn(String userId) {
        String key = props.supabase().serviceRoleKey();
        if (!StringUtils.hasText(key) || !StringUtils.hasText(props.supabase().url())) {
            return false;
        }
        try {
            http.delete().uri(props.supabase().url().replaceAll("/+$", "") + "/auth/v1/admin/users/{id}", userId)
                    .header("apikey", key).header("Authorization", "Bearer " + key)
                    .retrieve().toBodilessEntity();
            return true;
        } catch (HttpClientErrorException.NotFound e) {
            return true;
        } catch (Exception e) {
            log.error("Account data was deleted but Supabase did not remove the sign-in: {}", e.getClass().getSimpleName());
            return false;
        }
    }
}
