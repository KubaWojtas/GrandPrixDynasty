package com.f1draft.historical;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(name = "driver_version", uniqueConstraints = @UniqueConstraint(name = "uq_driver_version", columnNames = {"driver_id", "season", "label"}))
public class DriverVersion {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch = FetchType.EAGER, optional = false) @JoinColumn(name = "driver_id", nullable = false) private DriverIdentity driver;
    @Column(nullable = false) private Integer season;
    @Column(nullable = false) private Integer rating;
    @Column(name = "constructor_name", nullable = false, length = 120) private String constructorName;
    @Column(nullable = false, length = 120) private String label = "Standard season version";
    protected DriverVersion() {}
    public DriverVersion(DriverIdentity driver, Integer season, Integer rating, String constructorName, String label) { this.driver=driver; this.season=season; this.rating=rating; this.constructorName=constructorName; this.label=label == null || label.isBlank() ? "Standard season version" : label; }
    public Long getId(){return id;} public String getName(){return driver.getName();} public Integer getSeason(){return season;} public Integer getRating(){return rating;} public String getConstructorName(){return constructorName;} public String getLabel(){return label;}
    @JsonIgnore public DriverIdentity getDriver(){return driver;}
    public void update(DriverIdentity driver, Integer season, Integer rating, String constructorName, String label) { this.driver=driver; this.season=season; this.rating=rating; this.constructorName=constructorName; this.label=label == null || label.isBlank() ? "Standard season version" : label; }
}
