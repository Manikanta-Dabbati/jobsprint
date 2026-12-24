package com.jobsprint;

import com.jobsprint.config.AppProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(AppProperties.class)
public class JobSprintApplication {

    public static void main(String[] args) {
        SpringApplication.run(JobSprintApplication.class, args);
    }
}
