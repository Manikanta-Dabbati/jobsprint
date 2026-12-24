package com.jobsprint.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "interview_checklist_items")
public class InterviewChecklistItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "interview_id", nullable = false)
    private Interview interview;

    @Column(nullable = false, length = 255)
    private String label;

    @Column(nullable = false)
    private boolean completed = false;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;

    public InterviewChecklistItem() {}
    public InterviewChecklistItem(Interview interview, String label, boolean completed, int sortOrder) {
        this.interview = interview;
        this.label = label;
        this.completed = completed;
        this.sortOrder = sortOrder;
    }

    public Long getId() { return id; }
    public Interview getInterview() { return interview; }
    public void setInterview(Interview interview) { this.interview = interview; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public boolean isCompleted() { return completed; }
    public void setCompleted(boolean completed) { this.completed = completed; }
    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
}
