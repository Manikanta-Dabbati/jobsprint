package com.jobsprint.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "user_target_roles")
public class UserTargetRole {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "role_name", nullable = false, length = 120)
    private String roleName;

    public UserTargetRole() {}
    public UserTargetRole(User user, String roleName) {
        this.user = user;
        this.roleName = roleName;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getRoleName() { return roleName; }
    public void setRoleName(String roleName) { this.roleName = roleName; }
}
