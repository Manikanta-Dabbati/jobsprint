# syntax=docker/dockerfile:1.7
FROM maven:3.9.9-eclipse-temurin-21-alpine AS builder
WORKDIR /workspace
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -DskipTests package

FROM eclipse-temurin:21.0.6_7-jre-alpine
WORKDIR /app
RUN addgroup -S jobsprint && adduser -S jobsprint -G jobsprint \
    && mkdir -p /var/lib/jobsprint/uploads \
    && chown -R jobsprint:jobsprint /app /var/lib/jobsprint
COPY --from=builder /workspace/target/jobsprint-backend-*.jar /app/app.jar
USER jobsprint
EXPOSE 8080
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
