package com.f1draft.historical;

import jakarta.persistence.*;

@Entity
@Table(name = "constructor_season", uniqueConstraints = @UniqueConstraint(name = "uq_constructor_season", columnNames = {"constructor_name", "season"}))
public class ConstructorSeason {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "constructor_name", nullable = false, length = 120) private String name;
    @Column(nullable = false) private Integer season;
    @Column(nullable = false) private Integer rating;
    @Column(nullable = false) private Integer reliability;
    @Column(nullable = false, length = 16) private String color;
    @Column(name = "engine_supplier", length = 120) private String engineSupplier;
    @Column(name = "team_principal", length = 120) private String teamPrincipal;
    protected ConstructorSeason() {}
    public ConstructorSeason(String name,Integer season,Integer rating,Integer reliability,String color,String engineSupplier,String teamPrincipal){update(name,season,rating,reliability,color,engineSupplier,teamPrincipal);}
    public Long getId(){return id;} public String getName(){return name;} public Integer getSeason(){return season;} public Integer getRating(){return rating;} public Integer getReliability(){return reliability;} public String getColor(){return color;} public String getEngineSupplier(){return engineSupplier;} public String getTeamPrincipal(){return teamPrincipal;}
    public void update(String name,Integer season,Integer rating,Integer reliability,String color,String engineSupplier,String teamPrincipal){this.name=name;this.season=season;this.rating=rating;this.reliability=reliability;this.color=color==null||color.isBlank()?"#ff3b45":color;this.engineSupplier=engineSupplier;this.teamPrincipal=teamPrincipal;}
}
