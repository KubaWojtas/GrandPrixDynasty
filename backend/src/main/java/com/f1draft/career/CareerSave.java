package com.f1draft.career;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

/** Persistent snapshot for a single-player career. Ownership must come from authenticated identity. */
@Entity
@Table(name = "career_save")
public class CareerSave {
    @Id
    private UUID id;

    @Column(name = "owner_player_id", nullable = false, updatable = false)
    private UUID ownerPlayerId;

    @Column(name = "save_name", nullable = false, length = 80)
    private String saveName;

    @Column(name = "save_format_version", nullable = false)
    private int saveFormatVersion;

    @Column(name = "career_season_year")
    private Integer careerSeasonYear;

    @Column(name = "current_round")
    private Integer currentRound;

    @Version
    @Column(nullable = false)
    private long revision;

    @Column(nullable = false, columnDefinition = "jsonb")
    private String payload;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected CareerSave() {}

    public CareerSave(UUID id, UUID ownerPlayerId, String saveName, int saveFormatVersion,
                      Integer careerSeasonYear, Integer currentRound, String payload) {
        this.id = id;
        this.ownerPlayerId = ownerPlayerId;
        this.saveName = saveName;
        this.saveFormatVersion = saveFormatVersion;
        this.careerSeasonYear = careerSeasonYear;
        this.currentRound = currentRound;
        this.payload = payload;
    }

    @PrePersist
    void beforeInsert() {
        Instant now = Instant.now();
        createdAt = now;
        updatedAt = now;
        if (revision < 1) revision = 1;
    }

    @PreUpdate
    void beforeUpdate() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public UUID getOwnerPlayerId() { return ownerPlayerId; }
    public String getSaveName() { return saveName; }
    public int getSaveFormatVersion() { return saveFormatVersion; }
    public Integer getCareerSeasonYear() { return careerSeasonYear; }
    public Integer getCurrentRound() { return currentRound; }
    public long getRevision() { return revision; }
    public String getPayload() { return payload; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void replaceSnapshot(String saveName, int saveFormatVersion, Integer careerSeasonYear,
                                Integer currentRound, String payload) {
        this.saveName = saveName;
        this.saveFormatVersion = saveFormatVersion;
        this.careerSeasonYear = careerSeasonYear;
        this.currentRound = currentRound;
        this.payload = payload;
    }
}
