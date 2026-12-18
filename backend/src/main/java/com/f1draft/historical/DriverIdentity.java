package com.f1draft.historical;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(name = "driver_identity", uniqueConstraints = @UniqueConstraint(name = "uq_driver_identity_name", columnNames = "name"))
public class DriverIdentity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true, length = 120) private String name;
    protected DriverIdentity() {}
    public DriverIdentity(String name) { this.name=name.trim(); }
    public Long getId(){return id;}
    public String getName(){return name;}
}
