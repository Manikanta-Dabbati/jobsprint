package com.jobsprint.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "application_skills")
public class ApplicationSkill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false)
    private JobApplication application;

    @Column(name = "skill_name", nullable = false, length = 100)
    private String skillName;

    public ApplicationSkill() {}
    public ApplicationSkill(JobApplication application, String skillName) {
        this.application = application;
        this.skillName = skillName;
    }

    public Long getId() { return id; }
    public JobApplication getApplication() { return application; }
    public void setApplication(JobApplication application) { this.application = application; }
    public String getSkillName() { return skillName; }
    public void setSkillName(String skillName) { this.skillName = skillName; }
}
