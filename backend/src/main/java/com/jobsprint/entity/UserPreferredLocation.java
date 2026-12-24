package com.jobsprint.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "user_preferred_locations")
public class UserPreferredLocation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "location_name", nullable = false, length = 120)
    private String locationName;

    public UserPreferredLocation() {}
    public UserPreferredLocation(User user, String locationName) {
        this.user = user;
        this.locationName = locationName;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getLocationName() { return locationName; }
    public void setLocationName(String locationName) { this.locationName = locationName; }
}
